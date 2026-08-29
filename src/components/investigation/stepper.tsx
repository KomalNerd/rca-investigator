"use client";

import { Check } from "lucide-react";
import {
  INVESTIGATION_STAGES,
  type InvestigationStage,
} from "@/lib/types";
import { STAGE_LABELS } from "@/lib/display";
import { cn } from "@/lib/utils";

export function InvestigationStepper({ stage }: { stage: InvestigationStage }) {
  const currentIndex = INVESTIGATION_STAGES.indexOf(stage);

  return (
    <ol className="flex flex-wrap items-center gap-y-3">
      {INVESTIGATION_STAGES.map((s, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <li key={s} className="flex items-center">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border text-xs font-semibold",
                  done && "border-emerald-500 bg-emerald-500/15 text-emerald-300",
                  active && "border-indigo-500 bg-indigo-500/15 text-indigo-300 animate-pulse-ring",
                  !done && !active && "border-zinc-700 bg-zinc-900 text-zinc-500",
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-xs font-medium",
                  active ? "text-zinc-100" : done ? "text-zinc-300" : "text-zinc-500",
                )}
              >
                {STAGE_LABELS[s]}
              </span>
            </div>
            {i < INVESTIGATION_STAGES.length - 1 && (
              <span
                className={cn(
                  "mx-2 h-px w-6 sm:w-10",
                  i < currentIndex ? "bg-emerald-500/60" : "bg-zinc-700",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
