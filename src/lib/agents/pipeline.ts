/**
 * Investigation pipeline orchestration.
 *
 * Runs agent skills in sequence, threading each skill's output into the next
 * skill's context and streaming progress (activities + detail lines) back to the
 * caller via `onUpdate`. The pipeline is UI-agnostic: the Zustand store simply
 * replaces its investigation with whatever the pipeline emits.
 */

import type { AIProvider } from "@/lib/ai";
import type { ConnectorManager } from "@/lib/connectors";
import type {
  AgentActivity,
  CommitDiff,
  EvidenceAnchor,
  EvidenceBundle,
  Investigation,
  PullRequestDraft,
  RCAReport,
} from "@/lib/types";
import { createId } from "@/lib/utils";
import type { AgentSkill, SkillContext } from "./types";
import {
  anchorDiscoverySkill,
  codeAnalyzerSkill,
  prDrafterSkill,
  rcaEngineSkill,
  telemetryCorrelatorSkill,
} from "./registry";

export interface PipelineDeps {
  connectors: ConnectorManager;
  ai: AIProvider;
}

/** Called after every incremental change so the UI can render live progress. */
export type PipelineUpdate = (investigation: Investigation) => void;

function clone(inv: Investigation): Investigation {
  return structuredClone(inv);
}

/** Merge a skill's typed result into the working investigation. */
function applyResult(
  working: Investigation,
  skillId: string,
  result: unknown,
): void {
  switch (skillId) {
    case anchorDiscoverySkill.id:
      working.anchor = result as EvidenceAnchor;
      working.stage = "evidence";
      working.status = "evidence";
      break;
    case telemetryCorrelatorSkill.id:
      working.evidence = result as EvidenceBundle;
      working.stage = "evidence";
      working.status = "evidence";
      break;
    case codeAnalyzerSkill.id:
      // codeAnalyzer mutates working.evidence.commits in-place and returns them.
      if (working.evidence) working.evidence.commits = result as CommitDiff[];
      break;
    case rcaEngineSkill.id:
      working.rca = result as RCAReport;
      working.stage = "validation";
      working.status = "validation";
      break;
    case prDrafterSkill.id:
      working.prDraft = result as PullRequestDraft;
      working.stage = "resolution";
      working.status = "resolution";
      break;
  }
  working.updatedAt = new Date().toISOString();
}

async function runSkill(
  skill: AgentSkill,
  working: Investigation,
  deps: PipelineDeps,
  onUpdate: PipelineUpdate,
): Promise<Investigation> {
  const activity: AgentActivity = {
    id: createId("act"),
    skillId: skill.id,
    skillName: skill.name,
    status: "running",
    startedAt: new Date().toISOString(),
    message: skill.description,
    details: [],
  };
  working.activities = [...working.activities, activity];
  onUpdate(clone(working));

  const ctx: SkillContext = {
    investigation: working,
    connectors: deps.connectors,
    ai: deps.ai,
    emit: (detail: string) => {
      activity.details = [...(activity.details ?? []), detail];
      onUpdate(clone(working));
    },
  };

  try {
    const result = await skill.run(ctx);
    applyResult(working, skill.id, result);
    activity.status = "succeeded";
    activity.finishedAt = new Date().toISOString();
    activity.message = `${skill.name} completed`;
    onUpdate(clone(working));
  } catch (err) {
    activity.status = "failed";
    activity.finishedAt = new Date().toISOString();
    activity.message =
      err instanceof Error ? err.message : `${skill.name} failed`;
    onUpdate(clone(working));
    throw err;
  }
  return working;
}

/**
 * Automated triage: Anchor Discovery → Telemetry Correlation → Code Analysis →
 * RCA. Stops at the `validation` stage, awaiting human sign-off before any PR.
 */
export async function runTriage(
  investigation: Investigation,
  deps: PipelineDeps,
  onUpdate: PipelineUpdate,
): Promise<Investigation> {
  const started = Date.now();
  let working = clone(investigation);
  const metrics: NonNullable<Investigation["metrics"]> = { ...working.metrics };
  working.metrics = metrics;

  working = await runSkill(anchorDiscoverySkill, working, deps, onUpdate);
  metrics.timeToAnchorMs = Date.now() - started;
  working.metrics = metrics;

  working = await runSkill(telemetryCorrelatorSkill, working, deps, onUpdate);
  working = await runSkill(codeAnalyzerSkill, working, deps, onUpdate);
  metrics.timeToEvidenceMs = Date.now() - started;
  working.metrics = metrics;

  working = await runSkill(rcaEngineSkill, working, deps, onUpdate);
  metrics.timeToRcaMs = Date.now() - started;
  working.metrics = metrics;

  onUpdate(clone(working));
  return working;
}

/** Run a single skill by instance (used for re-running a stage). */
export async function runSingleSkill(
  skill: AgentSkill,
  investigation: Investigation,
  deps: PipelineDeps,
  onUpdate: PipelineUpdate,
): Promise<Investigation> {
  const working = clone(investigation);
  return runSkill(skill, working, deps, onUpdate);
}

/** Draft a PR from an accepted RCA (resolution stage). */
export async function runPrDrafter(
  investigation: Investigation,
  deps: PipelineDeps,
  onUpdate: PipelineUpdate,
): Promise<Investigation> {
  const working = clone(investigation);
  return runSkill(prDrafterSkill, working, deps, onUpdate);
}
