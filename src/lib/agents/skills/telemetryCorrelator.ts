import type {
  Correlation,
  EvidenceBundle,
  EvidenceRef,
} from "@/lib/types";
import { createId } from "@/lib/utils";
import { telemetryPrompt } from "../prompts";
import type { AgentSkill, SkillContext } from "../types";

/**
 * Telemetry Correlator Skill — pulls logs, traces, and metrics through the
 * telemetry adapter, filters false positives, and surfaces cross-boundary
 * correlations into an EvidenceBundle.
 */
export const telemetryCorrelatorSkill: AgentSkill<EvidenceBundle> = {
  id: "telemetry-correlator",
  name: "Telemetry Correlator",
  description:
    "Synthesizes logs/traces/metrics across service boundaries and filters noise.",
  stage: "evidence",

  async run(ctx: SkillContext): Promise<EvidenceBundle> {
    const anchor = ctx.investigation.anchor;
    if (!anchor) throw new Error("Telemetry correlation requires an anchor");

    const telemetry = ctx.connectors.telemetry();
    const scmConfig = ctx.connectors.getConfig("sourceControl");

    ctx.emit(`Querying ${telemetry.provider} logs within the anchored window`);
    const logs = await telemetry.fetchLogs(anchor, anchor.timeWindow);

    const noise = logs.filter((l) => l.falsePositive).length;
    const signal = logs.filter((l) => !l.falsePositive);
    ctx.emit(
      `Fetched ${logs.length} log lines; filtered ${noise} false positive(s)`,
    );

    const correlationId = anchor.correlationIds[0] ?? "";
    ctx.emit(`Fetching traces for ${anchor.service} (${correlationId || "all"})`);
    const traces = await telemetry.getTraces(anchor.service ?? "", correlationId);

    ctx.emit(`Loading metrics summary for ${anchor.service}`);
    const metrics = await telemetry.getMetricsSummary(
      anchor.service ?? "",
      anchor.timeWindow,
    );

    const correlations = buildCorrelations(signal, traces, metrics);
    correlations.forEach((c) => ctx.emit(`Correlation: ${c.summary}`));

    const bundle: EvidenceBundle = {
      id: createId("evb"),
      investigationId: ctx.investigation.id,
      anchor,
      logs,
      traces,
      metrics,
      commits: [], // populated by the Code & Commit Analyzer skill
      collectedAt: new Date().toISOString(),
      sources: {
        telemetry: telemetry.provider,
        sourceControl: scmConfig?.provider,
        issueTracker: ctx.connectors.getConfig("issueTracker")?.provider,
      },
      correlations,
    };

    const draft = buildTelemetryNarrative(bundle, noise);
    const { system, prompt } = telemetryPrompt(anchor, draft);
    const ai = await ctx.ai.complete({ system, prompt });
    // Attach the AI narrative as the first correlation's summary enrichment.
    if (ai.text) {
      bundle.correlations.unshift({
        id: createId("corr"),
        summary: ai.text,
        strength: 0.6,
        refs: [],
      });
    }

    return bundle;
  },
};

function buildCorrelations(
  logs: EvidenceBundle["logs"],
  traces: EvidenceBundle["traces"],
  metrics: EvidenceBundle["metrics"],
): Correlation[] {
  const correlations: Correlation[] = [];

  const errorLogs = logs.filter((l) => l.level === "error" || l.level === "fatal");
  if (errorLogs.length) {
    const refs: EvidenceRef[] = errorLogs.slice(0, 3).map((l) => ({
      kind: "log",
      id: l.id,
      label: `${l.service} · ${l.level}`,
      excerpt: l.message,
    }));
    correlations.push({
      id: createId("corr"),
      summary: `${errorLogs.length} error/fatal log lines cluster on ${errorLogs[0].service} within the window`,
      strength: 0.82,
      refs,
    });
  }

  const errorTraces = traces.filter((t) => t.status === "error");
  if (errorTraces.length) {
    const t = errorTraces[0];
    const failingSpan = t.spans.find((s) => s.status === "error");
    correlations.push({
      id: createId("corr"),
      summary: `Trace ${t.traceId} fails at ${failingSpan?.service}/${failingSpan?.operation}`,
      strength: 0.88,
      refs: [
        { kind: "trace", id: t.traceId, label: `${t.rootService} trace`, excerpt: failingSpan?.operation },
      ],
    });
  }

  const breached = metrics.series.filter(
    (s) => s.threshold != null && s.points.some((p) => p.value >= (s.threshold as number)),
  );
  breached.forEach((s) => {
    const peak = Math.max(...s.points.map((p) => p.value));
    correlations.push({
      id: createId("corr"),
      summary: `${s.name} breached threshold ${s.threshold}${s.unit} (peak ${peak}${s.unit})`,
      strength: 0.8,
      refs: [{ kind: "metric", id: s.id, label: s.name }],
    });
  });

  return correlations;
}

function buildTelemetryNarrative(bundle: EvidenceBundle, noise: number): string {
  const { metrics } = bundle;
  return [
    `Collected ${bundle.logs.length} logs (${noise} filtered as noise), ${bundle.traces.length} trace(s), and ${metrics.series.length} metric series.`,
    `Current error rate ${(metrics.errorRate * 100).toFixed(1)}%, p95 ${metrics.p95LatencyMs}ms, saturation ${(metrics.saturation * 100).toFixed(0)}%.`,
    `Key correlations: ${bundle.correlations.map((c) => c.summary).join("; ") || "none"}.`,
  ].join(" ");
}
