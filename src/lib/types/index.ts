/**
 * Core domain types for the AI-Powered Production Investigation & RCA Platform.
 *
 * These types are the single source of truth shared across the connector engine,
 * the agent pipeline, the AI provider SDK, and the UI layer. They are intentionally
 * transport-agnostic so mock adapters and live adapters can produce the same shapes.
 */

// ---------------------------------------------------------------------------
// Primitives & shared enums
// ---------------------------------------------------------------------------

export type ISODateString = string;

export type Severity = "sev1" | "sev2" | "sev3" | "sev4";

export type Environment = "production" | "staging" | "development" | "unknown";

export type InvestigationStatus =
  | "intake"
  | "evidence"
  | "rca"
  | "validation"
  | "resolution"
  | "closed";

/** The discrete stages an investigation moves through in the studio stepper. */
export const INVESTIGATION_STAGES = [
  "intake",
  "evidence",
  "rca",
  "validation",
  "resolution",
] as const;

export type InvestigationStage = (typeof INVESTIGATION_STAGES)[number];

export type ConfidenceScore = number; // 0..1

export interface TimeRange {
  from: ISODateString;
  to: ISODateString;
}

/** A reference back to a piece of evidence, used to justify hypotheses & RCA. */
export interface EvidenceRef {
  kind: "log" | "trace" | "metric" | "commit" | "diff" | "issue" | "knowledge";
  id: string;
  label: string;
  /** Optional human-readable snippet shown inline on hover / in cards. */
  excerpt?: string;
}

// ---------------------------------------------------------------------------
// Issue / Ticket intake
// ---------------------------------------------------------------------------

export interface IssueTicket {
  id: string;
  key: string; // e.g. JIRA-1234
  source: "jira" | "linear" | "servicenow" | "manual";
  title: string;
  description: string;
  reporter?: string;
  assignee?: string;
  severity: Severity;
  status: string;
  service?: string;
  environment: Environment;
  labels: string[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
  /** Raw provider payload preserved for adapters that need round-tripping. */
  raw?: Record<string, unknown>;
}

/**
 * The structured "anchor" extracted from a freeform ticket by the
 * Anchor Discovery skill. Anchors focus the rest of the investigation.
 */
export interface EvidenceAnchor {
  customerIds: string[];
  correlationIds: string[];
  service?: string;
  environment: Environment;
  timeWindow: TimeRange;
  errorSignatures: string[];
  affectedEndpoints: string[];
  affectedPlatforms: string[]; // e.g. ["ios", "android", "backend"]
  keywords: string[];
  confidence: ConfidenceScore;
  /** Free-form reasoning notes emitted by the skill for transparency. */
  notes?: string;
}

// ---------------------------------------------------------------------------
// Telemetry evidence
// ---------------------------------------------------------------------------

export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

export interface LogEntry {
  id: string;
  timestamp: ISODateString;
  level: LogLevel;
  service: string;
  message: string;
  attributes?: Record<string, string | number | boolean | null>;
  traceId?: string;
  spanId?: string;
  /** True when a correlator flags this line as likely irrelevant noise. */
  falsePositive?: boolean;
}

export interface TraceSpan {
  spanId: string;
  parentSpanId?: string;
  service: string;
  operation: string;
  startTime: ISODateString;
  durationMs: number;
  status: "ok" | "error";
  attributes?: Record<string, string | number | boolean | null>;
}

export interface Trace {
  traceId: string;
  rootService: string;
  startTime: ISODateString;
  totalDurationMs: number;
  status: "ok" | "error";
  spans: TraceSpan[];
}

export interface MetricPoint {
  timestamp: ISODateString;
  value: number;
}

export interface MetricSeries {
  id: string;
  name: string;
  unit: string;
  service: string;
  points: MetricPoint[];
  /** Optional threshold used by the UI to highlight breaches. */
  threshold?: number;
}

export interface MetricsSummary {
  errorRate: number; // 0..1
  p95LatencyMs: number;
  throughputRpm: number;
  saturation: number; // 0..1
  series: MetricSeries[];
}

// ---------------------------------------------------------------------------
// Source control evidence
// ---------------------------------------------------------------------------

export interface CommitDiff {
  sha: string;
  author: string;
  message: string;
  timestamp: ISODateString;
  repo: string;
  branch: string;
  filesChanged: string[];
  additions: number;
  deletions: number;
  /** Unified diff text. */
  patch: string;
  /** Heuristic score of how likely this commit is implicated (0..1). */
  suspicionScore?: ConfidenceScore;
  pullRequestUrl?: string;
}

export interface BlameLine {
  lineNumber: number;
  content: string;
  sha: string;
  author: string;
  timestamp: ISODateString;
}

export interface PullRequestDraft {
  repo: string;
  baseBranch: string;
  headBranch: string;
  title: string;
  description: string;
  diff: string;
  labels: string[];
}

export interface PullRequest extends PullRequestDraft {
  id: string;
  number: number;
  url: string;
  state: "draft" | "open" | "merged" | "closed";
  createdAt: ISODateString;
}

// ---------------------------------------------------------------------------
// Evidence bundle (aggregated output of correlation)
// ---------------------------------------------------------------------------

export interface EvidenceBundle {
  id: string;
  investigationId: string;
  anchor: EvidenceAnchor;
  logs: LogEntry[];
  traces: Trace[];
  metrics: MetricsSummary;
  commits: CommitDiff[];
  collectedAt: ISODateString;
  /** Provider/source attribution for each evidence category. */
  sources: {
    telemetry?: string;
    sourceControl?: string;
    issueTracker?: string;
  };
  /** High level correlations the correlator skill surfaced. */
  correlations: Correlation[];
}

export interface Correlation {
  id: string;
  summary: string;
  strength: ConfidenceScore;
  refs: EvidenceRef[];
}

// ---------------------------------------------------------------------------
// Hypotheses & RCA
// ---------------------------------------------------------------------------

export type HypothesisStatus =
  | "proposed"
  | "investigating"
  | "confirmed"
  | "rejected";

export interface Hypothesis {
  id: string;
  title: string;
  description: string;
  category: string; // e.g. "auth", "network", "data", "deployment"
  confidence: ConfidenceScore;
  status: HypothesisStatus;
  supportingEvidence: EvidenceRef[];
  contradictingEvidence: EvidenceRef[];
  /** Reasoning chain the RCA engine emitted. */
  rationale: string;
  /** Suggested next actions to confirm/reject. */
  nextSteps: string[];
  /** Set once an engineer validates or rejects the hypothesis. */
  validation?: HypothesisValidation;
  /** Link to a knowledge pattern this hypothesis matched, if any. */
  matchedPatternId?: string;
}

export interface HypothesisValidation {
  decision: "accepted" | "rejected";
  validatedBy: string;
  validatedAt: ISODateString;
  comment?: string;
}

export interface RCAReport {
  id: string;
  investigationId: string;
  summary: string;
  rootCause: string;
  impact: string;
  contributingFactors: string[];
  recommendedFix: string;
  preventiveActions: string[];
  confidence: ConfidenceScore;
  hypotheses: Hypothesis[];
  acceptedHypothesisId?: string;
  generatedAt: ISODateString;
  /** The AI provider/model that authored this report. */
  generatedBy?: string;
}

// ---------------------------------------------------------------------------
// Investigation aggregate
// ---------------------------------------------------------------------------

export interface AgentActivity {
  id: string;
  skillId: string;
  skillName: string;
  status: "pending" | "running" | "succeeded" | "failed";
  startedAt?: ISODateString;
  finishedAt?: ISODateString;
  message: string;
  /** Structured detail lines for the activity timeline. */
  details?: string[];
}

export interface Investigation {
  id: string;
  ticket: IssueTicket;
  status: InvestigationStatus;
  stage: InvestigationStage;
  anchor?: EvidenceAnchor;
  evidence?: EvidenceBundle;
  rca?: RCAReport;
  pullRequest?: PullRequest;
  prDraft?: PullRequestDraft;
  activities: AgentActivity[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
  /** MTTR tracking metadata. */
  metrics?: {
    timeToAnchorMs?: number;
    timeToEvidenceMs?: number;
    timeToRcaMs?: number;
  };
}

// ---------------------------------------------------------------------------
// Knowledge base
// ---------------------------------------------------------------------------

export type KnowledgePatternKind =
  | "fingerprint"
  | "safe-query"
  | "anti-pattern"
  | "runbook";

export interface KnowledgePattern {
  id: string;
  kind: KnowledgePatternKind;
  title: string;
  description: string;
  tags: string[];
  /** Regex / vector-style signatures used to match new incidents. */
  signatures: string[];
  /** Parameterized query templates (for safe-query kind). */
  queryTemplate?: string;
  /** Documented root cause + fix for fingerprint kind. */
  rootCause?: string;
  recommendedFix?: string;
  /** For anti-patterns: why this hypothesis is a dead end. */
  rejectionReason?: string;
  linkedIncidentIds: string[];
  confidence: ConfidenceScore;
  timesMatched: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  /** Simple numeric embedding for cosine similarity in the mock vector store. */
  embedding?: number[];
}

export interface KnowledgeSearchResult {
  pattern: KnowledgePattern;
  score: ConfidenceScore;
}

// ---------------------------------------------------------------------------
// Connector configuration
// ---------------------------------------------------------------------------

export type ConnectorCategory =
  | "telemetry"
  | "sourceControl"
  | "issueTracker"
  | "collaboration"
  | "knowledgeBase";

export type ConnectorProviderId =
  // telemetry
  | "dynatrace"
  | "newrelic"
  | "cloudwatch"
  | "s3-logs"
  // source control
  | "github"
  | "bitbucket"
  | "gitlab"
  // issue trackers
  | "jira"
  | "linear"
  | "servicenow"
  // collaboration
  | "slack"
  | "teams"
  // knowledge base
  | "vector-store"
  | "in-memory"
  // universal mock
  | "mock";

export type ConnectionStatus =
  | "connected"
  | "disconnected"
  | "error"
  | "connecting";

export interface ConnectorConfig {
  id: string;
  category: ConnectorCategory;
  provider: ConnectorProviderId;
  label: string;
  /** When true the connector uses built-in mock data instead of live APIs. */
  useMock: boolean;
  status: ConnectionStatus;
  /** Non-secret settings (base URLs, org names, region, etc.). */
  settings: Record<string, string>;
  /**
   * Secret material is never persisted to disk in the prototype; it lives only
   * in the BYOK settings store in-memory / localStorage on the client.
   */
  hasCredentials: boolean;
  lastCheckedAt?: ISODateString;
  statusMessage?: string;
}

// ---------------------------------------------------------------------------
// AI provider configuration (BYOK)
// ---------------------------------------------------------------------------

export type AIProviderId = "anthropic" | "openai" | "bedrock" | "mock";

export interface AIModelOption {
  id: string;
  label: string;
  provider: AIProviderId;
  contextWindow: number;
}

export interface AIProviderConfig {
  provider: AIProviderId;
  apiKey?: string;
  model: string;
  /** For Bedrock / self-hosted gateways. */
  region?: string;
  baseUrl?: string;
  temperature: number;
  maxTokens: number;
}

export interface AICompletionRequest {
  system: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  /** When true the provider should return strict JSON. */
  json?: boolean;
}

export interface AICompletionResponse {
  text: string;
  model: string;
  provider: AIProviderId;
  usage?: { inputTokens: number; outputTokens: number };
  /** True when the response came from the deterministic mock provider. */
  mocked: boolean;
}
