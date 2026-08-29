/**
 * Connector & Adapter Engine — abstract interfaces.
 *
 * Every external service category is represented by a typed adapter interface.
 * Mock adapters implement these for the prototype; live adapters (GitHub REST,
 * Jira Cloud, Dynatrace API, ...) implement the same contract so switching is a
 * matter of registering a different provider — no call-site changes required.
 */

import type {
  BlameLine,
  CommitDiff,
  ConnectionStatus,
  ConnectorCategory,
  ConnectorConfig,
  ConnectorProviderId,
  EvidenceAnchor,
  IssueTicket,
  KnowledgePattern,
  KnowledgeSearchResult,
  LogEntry,
  MetricsSummary,
  PullRequest,
  PullRequestDraft,
  TimeRange,
  Trace,
} from "@/lib/types";

/** Result of a connectivity probe. */
export interface HealthCheckResult {
  status: ConnectionStatus;
  message: string;
  checkedAt: string;
}

/** Common surface implemented by every adapter. */
export interface IAdapter {
  readonly category: ConnectorCategory;
  readonly provider: ConnectorProviderId;
  readonly config: ConnectorConfig;
  /** Whether this adapter is backed by mock data. */
  readonly isMock: boolean;
  /** Probe connectivity / credentials. */
  healthCheck(): Promise<HealthCheckResult>;
}

// ---------------------------------------------------------------------------
// Telemetry / observability
// ---------------------------------------------------------------------------

export interface ITelemetryAdapter extends IAdapter {
  category: "telemetry";
  fetchLogs(anchor: EvidenceAnchor, timeRange: TimeRange): Promise<LogEntry[]>;
  getTraces(service: string, errorId: string): Promise<Trace[]>;
  getMetricsSummary(service: string, timeRange: TimeRange): Promise<MetricsSummary>;
}

// ---------------------------------------------------------------------------
// Source control / VCS
// ---------------------------------------------------------------------------

export interface ISourceControlAdapter extends IAdapter {
  category: "sourceControl";
  getRecentDiffs(
    repo: string,
    branch: string,
    timeWindow: TimeRange,
  ): Promise<CommitDiff[]>;
  blameFile(filePath: string, commitHash: string): Promise<BlameLine[]>;
  createPullRequest(draft: PullRequestDraft): Promise<PullRequest>;
}

// ---------------------------------------------------------------------------
// Issue trackers
// ---------------------------------------------------------------------------

export interface IIssueTrackerAdapter extends IAdapter {
  category: "issueTracker";
  getIssue(issueId: string): Promise<IssueTicket>;
  listIssues(): Promise<IssueTicket[]>;
  postInvestigationComment(issueId: string, rcaSummary: string): Promise<void>;
  updateStatus(issueId: string, status: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Collaboration (Slack / Teams)
// ---------------------------------------------------------------------------

export interface ICollaborationAdapter extends IAdapter {
  category: "collaboration";
  postMessage(channel: string, message: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Knowledge base / vector store
// ---------------------------------------------------------------------------

export interface IKnowledgeBaseAdapter extends IAdapter {
  category: "knowledgeBase";
  searchSimilarIncidents(
    query: string,
    tags?: string[],
  ): Promise<KnowledgeSearchResult[]>;
  listPatterns(): Promise<KnowledgePattern[]>;
  storeValidatedRCA(pattern: KnowledgePattern): Promise<KnowledgePattern>;
}

export type AnyAdapter =
  | ITelemetryAdapter
  | ISourceControlAdapter
  | IIssueTrackerAdapter
  | ICollaborationAdapter
  | IKnowledgeBaseAdapter;
