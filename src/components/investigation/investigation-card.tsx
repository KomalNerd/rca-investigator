import Link from "next/link";
import { ArrowRight, Clock, Server } from "lucide-react";
import type { Investigation } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { StageProgress } from "./stage-progress";
import { SEVERITY_META, STAGE_LABELS, STATUS_META } from "@/lib/display";
import { formatRelative } from "@/lib/utils";

export function InvestigationCard({ investigation }: { investigation: Investigation }) {
  const { ticket, status, stage } = investigation;
  const sev = SEVERITY_META[ticket.severity];
  const st = STATUS_META[status];

  return (
    <Link
      href={`/investigations/${investigation.id}`}
      className="group block rounded-xl border border-zinc-800 bg-[var(--color-panel)] p-4 transition-colors hover:border-zinc-700 hover:bg-zinc-900/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge variant={sev.variant}>{sev.label}</Badge>
            <span className="font-mono text-xs text-zinc-500">{ticket.key}</span>
          </div>
          <h3 className="mt-1.5 truncate text-sm font-medium text-zinc-100 group-hover:text-white">
            {ticket.title}
          </h3>
        </div>
        <ArrowRight className="size-4 shrink-0 text-zinc-600 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-300" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <Server className="size-3.5" />
          {ticket.service ?? "unknown"}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" />
          {formatRelative(investigation.updatedAt)}
        </span>
        <Badge variant={st.variant}>{st.label}</Badge>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <StageProgress stage={stage} />
        <span className="text-[11px] text-zinc-500">{STAGE_LABELS[stage]}</span>
      </div>
    </Link>
  );
}
