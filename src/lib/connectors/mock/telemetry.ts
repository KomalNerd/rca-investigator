import type {
  EvidenceAnchor,
  LogEntry,
  MetricsSummary,
  TimeRange,
  Trace,
} from "@/lib/types";
import { sleep } from "@/lib/utils";
import {
  INCIDENT_SCENARIOS,
  getScenarioByService,
} from "@/lib/data/incidents";
import { BaseAdapter } from "../base";
import type { ITelemetryAdapter } from "../interfaces";

/**
 * Mock telemetry adapter — synthesizes logs/traces/metrics from the incident
 * fixtures. Mirrors a Dynatrace/CloudWatch style API surface.
 */
export class MockTelemetryAdapter extends BaseAdapter implements ITelemetryAdapter {
  readonly category = "telemetry" as const;

  async fetchLogs(anchor: EvidenceAnchor, timeRange: TimeRange): Promise<LogEntry[]> {
    await sleep(350);
    const from = new Date(timeRange.from).getTime();
    const to = new Date(timeRange.to).getTime();
    const keywords = [
      ...anchor.errorSignatures,
      ...anchor.keywords,
      ...anchor.customerIds,
    ].map((k) => k.toLowerCase());

    const all = INCIDENT_SCENARIOS.flatMap((s) => s.logs);
    return all.filter((log) => {
      const ts = new Date(log.timestamp).getTime();
      const inWindow = ts >= from && ts <= to;
      const serviceMatch = anchor.service ? log.service === anchor.service : true;
      const keywordMatch =
        keywords.length === 0 ||
        keywords.some((k) => log.message.toLowerCase().includes(k));
      // Keep logs for the target service in-window, plus keyword hits from
      // neighbouring services (cross-boundary correlation).
      return inWindow && (serviceMatch || keywordMatch);
    });
  }

  async getTraces(service: string, errorId: string): Promise<Trace[]> {
    await sleep(250);
    const scenario = getScenarioByService(service);
    const traces = scenario?.traces ?? [];
    if (!errorId) return traces;
    return traces.filter(
      (t) =>
        t.traceId === errorId ||
        t.spans.some((sp) => sp.attributes?.["error.type"] === errorId),
    );
  }

  async getMetricsSummary(service: string): Promise<MetricsSummary> {
    await sleep(200);
    const scenario = getScenarioByService(service);
    return (
      scenario?.metrics ?? {
        errorRate: 0,
        p95LatencyMs: 0,
        throughputRpm: 0,
        saturation: 0,
        series: [],
      }
    );
  }
}
