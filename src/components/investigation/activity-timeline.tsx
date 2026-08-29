"use client";

import { CheckCircle2, CircleDashed, Loader2, XCircle } from "lucide-react";
import type { AgentActivity } from "@/lib/types";
import { cn } from "@/lib/utils";

function StatusIcon({ status }: { status: AgentActivity["status"] }) {
  switch (status) {
    case "running":
      return <Loader2 className="size-4 animate-spin text-indigo-400" />;
    case "succeeded":
      return <CheckCircle2 className="size-4 text-emerald-400" />;
    case "failed":
      return <XCircle className="size-4 text-rose-400" />;
    default:
      return <CircleDashed className="size-4 text-zinc-500" />;
  }
}

export function ActivityTimeline({ activities }: { activities: AgentActivity[] }) {
  if (!activities.length) {
    return (
      <p className="text-sm text-zinc-500">
        No agent activity yet. Run automated triage to begin.
      </p>
    );
  }

  return (
    <ol className="space-y-4">
      {activities.map((a, idx) => (
        <li key={a.id} className="relative pl-6">
          {idx < activities.length - 1 && (
            <span className="absolute left-[7px] top-5 h-[calc(100%+0.5rem)] w-px bg-zinc-800" />
          )}
          <span className="absolute left-0 top-0.5">
            <StatusIcon status={a.status} />
          </span>
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "text-sm font-medium",
                a.status === "failed" ? "text-rose-300" : "text-zinc-200",
              )}
            >
              {a.skillName}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">{a.message}</p>
          {a.details && a.details.length > 0 && (
            <ul className="mt-2 space-y-1 border-l border-zinc-800 pl-3">
              {a.details.map((d, i) => (
                <li key={i} className="text-[11px] leading-relaxed text-zinc-400">
                  {d}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
