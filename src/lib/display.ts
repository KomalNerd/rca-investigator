import type {
  ConnectionStatus,
  HypothesisStatus,
  InvestigationStage,
  InvestigationStatus,
  LogLevel,
  Severity,
} from "@/lib/types";

type BadgeVariant =
  | "default"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "muted";

export const SEVERITY_META: Record<Severity, { label: string; variant: BadgeVariant }> = {
  sev1: { label: "SEV1", variant: "danger" },
  sev2: { label: "SEV2", variant: "warning" },
  sev3: { label: "SEV3", variant: "info" },
  sev4: { label: "SEV4", variant: "muted" },
};

export const STAGE_LABELS: Record<InvestigationStage, string> = {
  intake: "Intake",
  evidence: "Evidence Bundle",
  rca: "RCA & Hypotheses",
  validation: "Engineer Validation",
  resolution: "Resolution / PR",
};

export const STATUS_META: Record<
  InvestigationStatus,
  { label: string; variant: BadgeVariant }
> = {
  intake: { label: "Intake", variant: "muted" },
  evidence: { label: "Evidence", variant: "info" },
  rca: { label: "RCA", variant: "brand" },
  validation: { label: "Awaiting Validation", variant: "warning" },
  resolution: { label: "Resolution", variant: "brand" },
  closed: { label: "Closed", variant: "success" },
};

export const HYPOTHESIS_META: Record<
  HypothesisStatus,
  { label: string; variant: BadgeVariant }
> = {
  proposed: { label: "Proposed", variant: "muted" },
  investigating: { label: "Investigating", variant: "info" },
  confirmed: { label: "Confirmed", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
};

export const CONNECTION_META: Record<
  ConnectionStatus,
  { label: string; variant: BadgeVariant }
> = {
  connected: { label: "Connected", variant: "success" },
  disconnected: { label: "Disconnected", variant: "muted" },
  error: { label: "Error", variant: "danger" },
  connecting: { label: "Connecting", variant: "info" },
};

export const LOG_LEVEL_META: Record<LogLevel, { color: string; label: string }> = {
  trace: { color: "text-zinc-500", label: "TRACE" },
  debug: { color: "text-zinc-400", label: "DEBUG" },
  info: { color: "text-sky-400", label: "INFO" },
  warn: { color: "text-amber-400", label: "WARN" },
  error: { color: "text-rose-400", label: "ERROR" },
  fatal: { color: "text-rose-300", label: "FATAL" },
};

export function confidenceVariant(score: number): BadgeVariant {
  if (score >= 0.75) return "success";
  if (score >= 0.5) return "warning";
  if (score >= 0.25) return "info";
  return "muted";
}
