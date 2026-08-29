import type {
  EvidenceRef,
  Hypothesis,
  KnowledgeSearchResult,
  RCAReport,
} from "@/lib/types";
import { clamp, createId } from "@/lib/utils";
import { rcaPrompt } from "../prompts";
import type { AgentSkill, SkillContext } from "../types";

/**
 * Hypothesis & RCA Engine Skill — ranks candidate root causes by combining the
 * VCS suspect, telemetry correlations, and historical knowledge patterns
 * (including anti-patterns that pre-emptively reject known dead ends).
 */
export const rcaEngineSkill: AgentSkill<RCAReport> = {
  id: "rca-engine",
  name: "Hypothesis & RCA Engine",
  description:
    "Evaluates confirmed vs rejected hypotheses using evidence and historical patterns.",
  stage: "rca",

  async run(ctx: SkillContext): Promise<RCAReport> {
    const evidence = ctx.investigation.evidence;
    const anchor = ctx.investigation.anchor;
    if (!evidence || !anchor) throw new Error("RCA requires evidence + anchor");

    const kb = ctx.connectors.knowledgeBase();
    const query = [
      ...anchor.errorSignatures,
      ...anchor.keywords,
      evidence.commits[0]?.message ?? "",
    ].join(" ");
    const tags = [
      anchor.service ?? "",
      ...anchor.affectedPlatforms,
      ...anchor.errorSignatures.map((s) => s.toLowerCase()),
    ];

    ctx.emit("Searching knowledge base for similar incidents");
    const matches = await kb.searchSimilarIncidents(query, tags);
    ctx.emit(
      `Matched ${matches.length} knowledge pattern(s): ${matches
        .map((m) => `${m.pattern.title} (${(m.score * 100).toFixed(0)}%)`)
        .join("; ") || "none"}`,
    );

    const hypotheses = buildHypotheses(ctx, matches);
    hypotheses.forEach((h) =>
      ctx.emit(`Hypothesis [${h.status}] ${h.title} — ${(h.confidence * 100).toFixed(0)}%`),
    );

    const top = hypotheses.find((h) => h.status === "confirmed") ?? hypotheses[0];
    const fingerprint = matches.find((m) => m.pattern.kind === "fingerprint");

    const report: RCAReport = {
      id: createId("rca"),
      investigationId: ctx.investigation.id,
      summary: buildRcaSummary(ctx, top, fingerprint),
      rootCause:
        fingerprint?.pattern.rootCause ??
        top?.description ??
        "Root cause not conclusively determined.",
      impact: buildImpact(ctx),
      contributingFactors: buildContributingFactors(ctx),
      recommendedFix:
        fingerprint?.pattern.recommendedFix ??
        top?.nextSteps[0] ??
        "Revert the implicated change and add a regression test.",
      preventiveActions: [
        "Add a regression test reproducing the failure path.",
        "Add an alert on the leading indicator metric that breached first.",
        matches.some((m) => m.pattern.kind === "safe-query")
          ? "Adopt the matched safe-query template to bound future log scans."
          : "Codify a safe-query template for this service.",
      ],
      confidence: top?.confidence ?? 0.5,
      hypotheses,
      generatedAt: new Date().toISOString(),
      generatedBy: `${ctx.ai.config.provider}:${ctx.ai.config.model}`,
    };

    const draft = report.summary;
    const { system, prompt } = rcaPrompt(evidence, hypotheses, draft);
    const ai = await ctx.ai.complete({ system, prompt });
    report.summary = ai.text || report.summary;
    report.generatedBy = `${ai.provider}:${ai.model}`;

    return report;
  },
};

function buildHypotheses(
  ctx: SkillContext,
  matches: KnowledgeSearchResult[],
): Hypothesis[] {
  const evidence = ctx.investigation.evidence!;
  const anchor = ctx.investigation.anchor!;
  const hypotheses: Hypothesis[] = [];

  const topCommit = evidence.commits[0];
  const fingerprint = matches.find((m) => m.pattern.kind === "fingerprint");
  const antiPattern = matches.find((m) => m.pattern.kind === "anti-pattern");

  // Primary hypothesis: implicated commit + matched fingerprint.
  if (topCommit) {
    const supporting: EvidenceRef[] = [
      {
        kind: "commit",
        id: topCommit.sha,
        label: `${topCommit.sha} · ${topCommit.author}`,
        excerpt: topCommit.message,
      },
      ...evidence.correlations
        .flatMap((c) => c.refs)
        .filter((r) => r.kind === "trace" || r.kind === "log")
        .slice(0, 2),
    ];
    if (fingerprint) {
      supporting.push({
        kind: "knowledge",
        id: fingerprint.pattern.id,
        label: fingerprint.pattern.title,
        excerpt: fingerprint.pattern.rootCause,
      });
    }
    hypotheses.push({
      id: createId("hyp"),
      title: `Recent change "${topCommit.message}" introduced the failure`,
      description:
        fingerprint?.pattern.rootCause ??
        `Commit ${topCommit.sha} modifying ${topCommit.filesChanged.join(", ")} correlates tightly with error onset.`,
      category: fingerprint?.pattern.tags[0] ?? anchor.affectedPlatforms[0] ?? "code-change",
      confidence: clamp(
        (topCommit.suspicionScore ?? 0.7) * 0.6 + (fingerprint?.score ?? 0.4) * 0.4 + 0.15,
        0,
        0.97,
      ),
      status: "confirmed",
      supportingEvidence: supporting,
      contradictingEvidence: [],
      rationale:
        `The commit landed immediately before error onset, touches the code path in the failing trace, ` +
        (fingerprint
          ? `and matches known fingerprint "${fingerprint.pattern.title}".`
          : `and is the only change in the blast radius.`),
      nextSteps: [
        fingerprint?.pattern.recommendedFix ?? "Revert the change on a canary and observe error rate.",
      ],
      matchedPatternId: fingerprint?.pattern.id,
    });
  }

  // Alternative hypothesis: infrastructure/load (lower confidence).
  const saturated = evidence.metrics.saturation > 0.85;
  hypotheses.push({
    id: createId("hyp"),
    title: saturated
      ? "Capacity/saturation under peak load"
      : "Transient dependency degradation",
    description: saturated
      ? "High saturation could independently cause errors under peak traffic."
      : "A transient upstream dependency blip could explain sporadic errors.",
    category: "infrastructure",
    confidence: saturated ? 0.45 : 0.28,
    status: "proposed",
    supportingEvidence: evidence.metrics.series
      .filter((s) => s.threshold != null)
      .slice(0, 1)
      .map((s) => ({ kind: "metric", id: s.id, label: s.name })),
    contradictingEvidence: topCommit
      ? [
          {
            kind: "commit",
            id: topCommit.sha,
            label: "recent change",
            excerpt: "Error onset aligns with a code change, not gradual load.",
          },
        ]
      : [],
    rationale:
      "Considered as an alternative, but error onset is a step-change aligned with a deploy rather than a gradual ramp.",
    nextSteps: ["Compare error onset timing against traffic ramp."],
  });

  // Anti-pattern: explicitly rejected dead-end pulled from knowledge base.
  if (antiPattern) {
    hypotheses.push({
      id: createId("hyp"),
      title: antiPattern.pattern.title,
      description: antiPattern.pattern.description,
      category: "anti-pattern",
      confidence: 0.05,
      status: "rejected",
      supportingEvidence: [],
      contradictingEvidence: [
        {
          kind: "knowledge",
          id: antiPattern.pattern.id,
          label: "anti-pattern",
          excerpt: antiPattern.pattern.rejectionReason,
        },
      ],
      rationale:
        antiPattern.pattern.rejectionReason ??
        "Previously investigated and debunked; skipped to save time.",
      nextSteps: [],
      matchedPatternId: antiPattern.pattern.id,
    });
  }

  return hypotheses.sort((a, b) => b.confidence - a.confidence);
}

function buildRcaSummary(
  ctx: SkillContext,
  top: Hypothesis | undefined,
  fingerprint: KnowledgeSearchResult | undefined,
): string {
  const anchor = ctx.investigation.anchor!;
  return [
    `Root cause (confidence ${((top?.confidence ?? 0) * 100).toFixed(0)}%): ${top?.title ?? "undetermined"}.`,
    fingerprint
      ? `Matches historical fingerprint "${fingerprint.pattern.title}".`
      : "",
    `Impact scoped to ${anchor.service} in ${anchor.environment}; signatures ${anchor.errorSignatures.join(", ") || "n/a"}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

function buildImpact(ctx: SkillContext): string {
  const m = ctx.investigation.evidence!.metrics;
  const anchor = ctx.investigation.anchor!;
  const custPart = anchor.customerIds.length
    ? `${anchor.customerIds.length}+ named customers`
    : "an unquantified customer segment";
  return `${(m.errorRate * 100).toFixed(1)}% error rate on ${anchor.service}, affecting ${custPart} (${anchor.affectedPlatforms.join("/") || "backend"}).`;
}

function buildContributingFactors(ctx: SkillContext): string[] {
  const evidence = ctx.investigation.evidence!;
  const factors: string[] = [];
  if (evidence.metrics.saturation > 0.85) {
    factors.push("Connection pool / capacity saturation amplified the failure under load.");
  }
  if (evidence.commits[0]?.filesChanged.some((f) => /config|yaml/.test(f))) {
    factors.push("A configuration change shipped without a canary/soak period.");
  }
  const noise = evidence.logs.filter((l) => l.falsePositive).length;
  if (noise) {
    factors.push(`${noise} noisy log source(s) initially obscured the signal.`);
  }
  if (!factors.length) {
    factors.push("Missing regression coverage for the affected code path.");
  }
  return factors;
}
