"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  GitCommitHorizontal,
  Link2,
} from "lucide-react";
import type {
  CommitDiff,
  EvidenceBundle,
  LogEntry,
  MetricSeries,
  Trace,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { DiffViewer } from "./diff-viewer";
import { LOG_LEVEL_META } from "@/lib/display";
import { cn, formatConfidence, formatTimestamp } from "@/lib/utils";

export function EvidenceExplorer({ evidence }: { evidence: EvidenceBundle }) {
  return (
    <div className="space-y-4">
      {evidence.correlations.length > 0 && (
        <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
            <Link2 className="size-3.5" /> Correlations
          </div>
          <ul className="space-y-1.5">
            {evidence.correlations.map((c) => (
              <li key={c.id} className="flex items-start gap-2 text-xs text-zinc-300">
                <Badge variant="brand">{formatConfidence(c.strength)}</Badge>
                <span className="leading-relaxed">{c.summary}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Tabs defaultValue="logs">
        <TabsList>
          <TabsTrigger value="logs">Logs ({evidence.logs.length})</TabsTrigger>
          <TabsTrigger value="traces">Traces ({evidence.traces.length})</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="commits">Commits ({evidence.commits.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="logs">
          <LogViewer logs={evidence.logs} />
        </TabsContent>
        <TabsContent value="traces">
          <TraceViewer traces={evidence.traces} />
        </TabsContent>
        <TabsContent value="metrics">
          <MetricsViewer evidence={evidence} />
        </TabsContent>
        <TabsContent value="commits">
          <CommitViewer commits={evidence.commits} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function LogViewer({ logs }: { logs: LogEntry[] }) {
  const [hideNoise, setHideNoise] = useState(false);
  const shown = hideNoise ? logs.filter((l) => !l.falsePositive) : logs;
  return (
    <div>
      <label className="mb-2 flex items-center gap-2 text-xs text-zinc-400">
        <input
          type="checkbox"
          checked={hideNoise}
          onChange={(e) => setHideNoise(e.target.checked)}
          className="accent-indigo-500"
        />
        Hide {logs.filter((l) => l.falsePositive).length} false positive(s)
      </label>
      <div className="max-h-96 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 font-mono text-xs">
        {shown.map((log) => {
          const meta = LOG_LEVEL_META[log.level];
          return (
            <div
              key={log.id}
              className={cn(
                "flex gap-3 border-b border-zinc-900 px-3 py-1.5 last:border-0",
                log.falsePositive && "opacity-45",
              )}
            >
              <span className="shrink-0 text-zinc-600">
                {formatTimestamp(log.timestamp)}
              </span>
              <span className={cn("w-12 shrink-0 font-semibold", meta.color)}>
                {meta.label}
              </span>
              <span className="shrink-0 text-zinc-500">{log.service}</span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-zinc-300">
                {log.message}
                {log.falsePositive && (
                  <Badge variant="muted" className="ml-2">
                    noise
                  </Badge>
                )}
              </span>
            </div>
          );
        })}
        {!shown.length && (
          <div className="p-4 text-center text-zinc-500">No log lines.</div>
        )}
      </div>
    </div>
  );
}

function TraceViewer({ traces }: { traces: Trace[] }) {
  if (!traces.length) {
    return <p className="text-sm text-zinc-500">No traces collected.</p>;
  }
  return (
    <div className="space-y-4">
      {traces.map((trace) => (
        <div key={trace.traceId} className="rounded-lg border border-zinc-800 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-xs text-zinc-300">{trace.traceId}</span>
            <Badge variant={trace.status === "error" ? "danger" : "success"}>
              {trace.status} · {trace.totalDurationMs}ms
            </Badge>
          </div>
          <div className="space-y-1">
            {trace.spans.map((span) => {
              const widthPct = Math.max(
                4,
                Math.min(100, (span.durationMs / trace.totalDurationMs) * 100),
              );
              const depth = span.parentSpanId ? 1 : 0;
              return (
                <div key={span.spanId} className="text-xs">
                  <div
                    className="flex items-center justify-between gap-2"
                    style={{ paddingLeft: depth * 16 }}
                  >
                    <span className="truncate text-zinc-300">
                      <span className="text-zinc-500">{span.service}</span> ·{" "}
                      {span.operation}
                    </span>
                    <span className="shrink-0 text-zinc-500">{span.durationMs}ms</span>
                  </div>
                  <div
                    className="mt-0.5 h-1.5 rounded-full"
                    style={{ marginLeft: depth * 16 }}
                  >
                    <div
                      className={cn(
                        "h-full rounded-full",
                        span.status === "error" ? "bg-rose-500" : "bg-sky-500",
                      )}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function MetricsViewer({ evidence }: { evidence: EvidenceBundle }) {
  const { metrics } = evidence;
  const stats = [
    { label: "Error rate", value: `${(metrics.errorRate * 100).toFixed(1)}%` },
    { label: "p95 latency", value: `${metrics.p95LatencyMs}ms` },
    { label: "Throughput", value: `${metrics.throughputRpm.toLocaleString()} rpm` },
    { label: "Saturation", value: `${(metrics.saturation * 100).toFixed(0)}%` },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3"
          >
            <div className="text-sm font-semibold text-zinc-100">{s.value}</div>
            <div className="text-[11px] text-zinc-500">{s.label}</div>
          </div>
        ))}
      </div>
      {metrics.series.map((series) => (
        <MetricChart key={series.id} series={series} />
      ))}
    </div>
  );
}

function MetricChart({ series }: { series: MetricSeries }) {
  const max = Math.max(...series.points.map((p) => p.value), series.threshold ?? 0);
  return (
    <div className="rounded-lg border border-zinc-800 p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-300">{series.name}</span>
        {series.threshold != null && (
          <span className="text-zinc-500">
            threshold {series.threshold}
            {series.unit}
          </span>
        )}
      </div>
      <div className="flex h-24 items-end gap-1.5">
        {series.points.map((p, i) => {
          const heightPct = max ? (p.value / max) * 100 : 0;
          const breached = series.threshold != null && p.value >= series.threshold;
          return (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-20 w-full items-end">
                <div
                  className={cn(
                    "w-full rounded-t",
                    breached ? "bg-rose-500" : "bg-indigo-500/70",
                  )}
                  style={{ height: `${Math.max(3, heightPct)}%` }}
                  title={`${p.value}${series.unit}`}
                />
              </div>
              <span className="text-[9px] text-zinc-600">
                {new Date(p.timestamp).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CommitViewer({ commits }: { commits: CommitDiff[] }) {
  const [open, setOpen] = useState<string | null>(commits[0]?.sha ?? null);
  if (!commits.length) {
    return <p className="text-sm text-zinc-500">No commits in the window.</p>;
  }
  return (
    <div className="space-y-2">
      {commits.map((c) => {
        const expanded = open === c.sha;
        const score = c.suspicionScore ?? 0;
        return (
          <div key={c.sha} className="rounded-lg border border-zinc-800">
            <button
              onClick={() => setOpen(expanded ? null : c.sha)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
            >
              {expanded ? (
                <ChevronDown className="size-4 shrink-0 text-zinc-500" />
              ) : (
                <ChevronRight className="size-4 shrink-0 text-zinc-500" />
              )}
              <GitCommitHorizontal className="size-4 shrink-0 text-zinc-500" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-zinc-200">
                  {c.message}
                </span>
                <span className="block font-mono text-[11px] text-zinc-500">
                  {c.sha} · {c.author} · +{c.additions}/-{c.deletions}
                </span>
              </span>
              <span className="w-24 shrink-0">
                <div className="mb-1 text-right text-[10px] text-zinc-500">
                  suspicion {formatConfidence(score)}
                </div>
                <Progress
                  value={score * 100}
                  indicatorClassName={
                    score >= 0.7
                      ? "bg-rose-500"
                      : score >= 0.4
                        ? "bg-amber-500"
                        : "bg-zinc-600"
                  }
                />
              </span>
            </button>
            {expanded && (
              <div className="border-t border-zinc-800 p-3">
                <DiffViewer diff={c.patch} />
                {c.pullRequestUrl && (
                  <a
                    href={c.pullRequestUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:underline"
                  >
                    <Link2 className="size-3" /> {c.pullRequestUrl}
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
