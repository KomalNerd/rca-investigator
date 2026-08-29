"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AIProviderConfig,
  ConnectorConfig,
  Investigation,
  KnowledgePattern,
  PullRequestDraft,
} from "@/lib/types";
import { createId } from "@/lib/utils";
import { ConnectorManager } from "@/lib/connectors";
import { DEFAULT_CONNECTOR_CONFIGS } from "@/lib/connectors";
import { createAIProvider, DEFAULT_AI_CONFIG } from "@/lib/ai";
import {
  runPrDrafter,
  runSingleSkill,
  runTriage,
  telemetryCorrelatorSkill,
  rcaEngineSkill,
} from "@/lib/agents";
import { seedInvestigations } from "@/lib/data/investigations";

interface AppState {
  investigations: Record<string, Investigation>;
  order: string[];
  aiConfig: AIProviderConfig;
  connectors: ConnectorConfig[];
  /** Ids of investigations currently running a pipeline (for spinners). */
  running: Record<string, boolean>;

  // selectors
  getInvestigation: (id: string) => Investigation | undefined;
  isRunning: (id: string) => boolean;

  // lifecycle
  seedIfEmpty: () => void;

  // pipeline
  runTriage: (id: string) => Promise<void>;
  rerunTelemetry: (id: string) => Promise<void>;
  rerunRca: (id: string) => Promise<void>;
  draftPr: (id: string) => Promise<void>;
  updatePrDraft: (id: string, patch: Partial<PullRequestDraft>) => void;
  createPr: (id: string) => Promise<void>;

  // human-in-the-loop
  validateHypothesis: (
    id: string,
    hypothesisId: string,
    decision: "accepted" | "rejected",
    comment?: string,
  ) => void;
  advanceToResolution: (id: string) => void;
  storeValidatedRca: (id: string) => Promise<void>;
  shareRca: (id: string) => Promise<void>;

  // settings
  setAiConfig: (patch: Partial<AIProviderConfig>) => void;
  updateConnector: (connectorId: string, patch: Partial<ConnectorConfig>) => void;
  resetAll: () => void;
}

function deps(get: () => AppState) {
  const state = get();
  return {
    connectors: new ConnectorManager(state.connectors),
    ai: createAIProvider(state.aiConfig),
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      investigations: {},
      order: [],
      aiConfig: DEFAULT_AI_CONFIG,
      connectors: DEFAULT_CONNECTOR_CONFIGS,
      running: {},

      getInvestigation: (id) => get().investigations[id],
      isRunning: (id) => !!get().running[id],

      seedIfEmpty: () => {
        if (get().order.length > 0) return;
        const seeded = seedInvestigations();
        set({
          investigations: Object.fromEntries(seeded.map((i) => [i.id, i])),
          order: seeded.map((i) => i.id),
        });
      },

      runTriage: async (id) => {
        const inv = get().investigations[id];
        if (!inv || get().running[id]) return;
        set((s) => ({ running: { ...s.running, [id]: true } }));
        try {
          await runTriage(inv, deps(get), (updated) =>
            set((s) => ({
              investigations: { ...s.investigations, [id]: updated },
            })),
          );
        } finally {
          set((s) => ({ running: { ...s.running, [id]: false } }));
        }
      },

      rerunTelemetry: async (id) => {
        const inv = get().investigations[id];
        if (!inv || get().running[id]) return;
        set((s) => ({ running: { ...s.running, [id]: true } }));
        try {
          await runSingleSkill(telemetryCorrelatorSkill, inv, deps(get), (u) =>
            set((s) => ({ investigations: { ...s.investigations, [id]: u } })),
          );
        } finally {
          set((s) => ({ running: { ...s.running, [id]: false } }));
        }
      },

      rerunRca: async (id) => {
        const inv = get().investigations[id];
        if (!inv || get().running[id]) return;
        set((s) => ({ running: { ...s.running, [id]: true } }));
        try {
          await runSingleSkill(rcaEngineSkill, inv, deps(get), (u) =>
            set((s) => ({ investigations: { ...s.investigations, [id]: u } })),
          );
        } finally {
          set((s) => ({ running: { ...s.running, [id]: false } }));
        }
      },

      draftPr: async (id) => {
        const inv = get().investigations[id];
        if (!inv || get().running[id]) return;
        set((s) => ({ running: { ...s.running, [id]: true } }));
        try {
          await runPrDrafter(inv, deps(get), (u) =>
            set((s) => ({ investigations: { ...s.investigations, [id]: u } })),
          );
        } finally {
          set((s) => ({ running: { ...s.running, [id]: false } }));
        }
      },

      updatePrDraft: (id, patch) => {
        const inv = get().investigations[id];
        if (!inv?.prDraft) return;
        set((s) => ({
          investigations: {
            ...s.investigations,
            [id]: { ...inv, prDraft: { ...inv.prDraft!, ...patch } },
          },
        }));
      },

      createPr: async (id) => {
        const inv = get().investigations[id];
        if (!inv || !inv.prDraft) return;
        const scm = deps(get).connectors.sourceControl();
        const pr = await scm.createPullRequest(inv.prDraft);
        set((s) => ({
          investigations: {
            ...s.investigations,
            [id]: {
              ...s.investigations[id],
              pullRequest: pr,
              status: "resolution",
              stage: "resolution",
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      validateHypothesis: (id, hypothesisId, decision, comment) => {
        const inv = get().investigations[id];
        if (!inv?.rca) return;
        const validatedAt = new Date().toISOString();
        const hypotheses = inv.rca.hypotheses.map((h) =>
          h.id === hypothesisId
            ? {
                ...h,
                status: decision === "accepted" ? ("confirmed" as const) : ("rejected" as const),
                validation: {
                  decision,
                  validatedBy: "you@acme.eng",
                  validatedAt,
                  comment,
                },
              }
            : h,
        );
        const acceptedHypothesisId =
          decision === "accepted" ? hypothesisId : inv.rca.acceptedHypothesisId;
        set((s) => ({
          investigations: {
            ...s.investigations,
            [id]: {
              ...inv,
              rca: { ...inv.rca!, hypotheses, acceptedHypothesisId },
              updatedAt: validatedAt,
            },
          },
        }));
      },

      advanceToResolution: (id) => {
        const inv = get().investigations[id];
        if (!inv) return;
        set((s) => ({
          investigations: {
            ...s.investigations,
            [id]: { ...inv, stage: "resolution", status: "resolution" },
          },
        }));
      },

      storeValidatedRca: async (id) => {
        const inv = get().investigations[id];
        if (!inv?.rca || !inv.anchor) return;
        const accepted = inv.rca.hypotheses.find(
          (h) => h.id === inv.rca!.acceptedHypothesisId,
        );
        const kb = deps(get).connectors.knowledgeBase();
        const pattern: KnowledgePattern = {
          id: createId("kp"),
          kind: "fingerprint",
          title: accepted?.title ?? inv.rca.rootCause.slice(0, 80),
          description: inv.rca.summary,
          tags: [
            inv.anchor.service ?? "",
            ...inv.anchor.affectedPlatforms,
            ...inv.anchor.errorSignatures.map((s) => s.toLowerCase()),
          ].filter(Boolean),
          signatures: inv.anchor.errorSignatures,
          rootCause: inv.rca.rootCause,
          recommendedFix: inv.rca.recommendedFix,
          linkedIncidentIds: [inv.ticket.id],
          confidence: inv.rca.confidence,
          timesMatched: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await kb.storeValidatedRCA(pattern);
        set((s) => ({
          investigations: {
            ...s.investigations,
            [id]: {
              ...inv,
              status: "closed",
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      shareRca: async (id) => {
        const inv = get().investigations[id];
        if (!inv?.rca) return;
        const d = deps(get);
        const summary = `RCA for ${inv.ticket.key}: ${inv.rca.rootCause}\n\nFix: ${inv.rca.recommendedFix}`;
        await d.connectors.issueTracker().postInvestigationComment(inv.ticket.id, summary);
        const channel =
          d.connectors.getConfig("collaboration")?.settings.defaultChannel ??
          "incidents";
        await d.connectors
          .collaboration()
          .postMessage(channel, `:mag: ${inv.ticket.key} RCA ready — ${inv.rca.rootCause}`);
      },

      setAiConfig: (patch) =>
        set((s) => ({ aiConfig: { ...s.aiConfig, ...patch } })),

      updateConnector: (connectorId, patch) =>
        set((s) => ({
          connectors: s.connectors.map((c) =>
            c.id === connectorId ? { ...c, ...patch } : c,
          ),
        })),

      resetAll: () => {
        const seeded = seedInvestigations();
        set({
          investigations: Object.fromEntries(seeded.map((i) => [i.id, i])),
          order: seeded.map((i) => i.id),
          aiConfig: DEFAULT_AI_CONFIG,
          connectors: DEFAULT_CONNECTOR_CONFIGS,
          running: {},
        });
      },
    }),
    {
      name: "rca-investigator-store",
      version: 1,
      partialize: (state) => ({
        investigations: state.investigations,
        order: state.order,
        aiConfig: state.aiConfig,
        connectors: state.connectors,
      }),
    },
  ),
);
