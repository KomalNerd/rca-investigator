import { INVESTIGATION_STAGES, type InvestigationStage } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Compact horizontal dots showing how far an investigation has progressed. */
export function StageProgress({ stage }: { stage: InvestigationStage }) {
  const currentIndex = INVESTIGATION_STAGES.indexOf(stage);
  return (
    <div className="flex items-center gap-1">
      {INVESTIGATION_STAGES.map((s, i) => (
        <span
          key={s}
          title={s}
          className={cn(
            "h-1.5 w-6 rounded-full",
            i < currentIndex && "bg-emerald-500",
            i === currentIndex && "bg-indigo-500",
            i > currentIndex && "bg-zinc-700",
          )}
        />
      ))}
    </div>
  );
}
