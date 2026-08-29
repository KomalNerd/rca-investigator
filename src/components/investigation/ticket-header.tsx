"use client";

import {
  CalendarClock,
  Loader2,
  Play,
  RotateCcw,
  Server,
  User,
} from "lucide-react";
import type { Investigation } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SEVERITY_META, STATUS_META } from "@/lib/display";
import { formatTimestamp } from "@/lib/utils";

export function TicketHeader({
  investigation,
  running,
  onRunTriage,
}: {
  investigation: Investigation;
  running: boolean;
  onRunTriage: () => void;
}) {
  const { ticket, anchor } = investigation;
  const sev = SEVERITY_META[ticket.severity];
  const st = STATUS_META[investigation.status];
  const hasRun = investigation.activities.length > 0;

  return (
    <div className="rounded-xl border border-zinc-800 bg-[var(--color-panel)] p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={sev.variant}>{sev.label}</Badge>
            <Badge variant={st.variant}>{st.label}</Badge>
            <span className="font-mono text-xs text-zinc-500">{ticket.key}</span>
            <Badge variant="muted">{ticket.source}</Badge>
          </div>
          <h1 className="mt-2 text-lg font-semibold text-zinc-100">{ticket.title}</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-zinc-400">
            {ticket.description}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <Server className="size-3.5" /> {ticket.service ?? "unknown"} · {ticket.environment}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="size-3.5" /> {ticket.reporter ?? "unknown"} → {ticket.assignee ?? "unassigned"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="size-3.5" /> created {formatTimestamp(ticket.createdAt)}
            </span>
          </div>

          {ticket.labels.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ticket.labels.map((l) => (
                <Badge key={l} variant="default">
                  {l}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 lg:w-52">
          <Button onClick={onRunTriage} disabled={running}>
            {running ? (
              <Loader2 className="size-4 animate-spin" />
            ) : hasRun ? (
              <RotateCcw className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
            {running ? "Investigating…" : hasRun ? "Re-run triage" : "Run automated triage"}
          </Button>
          {anchor && (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-2.5 text-[11px] text-zinc-400">
              <div className="mb-1 font-medium text-zinc-300">Time anchor</div>
              <div className="font-mono">{formatTimestamp(anchor.timeWindow.from)}</div>
              <div className="font-mono">→ {formatTimestamp(anchor.timeWindow.to)}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
