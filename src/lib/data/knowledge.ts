/**
 * Seed data for the self-improving Knowledge Store.
 *
 * Covers all four pattern kinds:
 *  - fingerprint : recurring root-cause signatures + fixes
 *  - safe-query  : parameterized query templates that prevent runaway scans
 *  - anti-pattern: debunked hypotheses the agent should not re-explore
 *  - runbook     : validated remediation playbooks
 */

import type { KnowledgePattern } from "@/lib/types";

const now = "2026-08-20T09:00:00.000Z";

export const SEED_KNOWLEDGE_PATTERNS: KnowledgePattern[] = [
  {
    id: "kp_token_skew",
    kind: "fingerprint",
    title: "Ambient token clock-skew guard rejects instead of refreshing",
    description:
      "A non-zero skew guard subtracted from TTL makes tokens within the guard window " +
      "compute a negative TTL and get rejected, forcing mass logouts instead of a refresh.",
    tags: ["auth", "token", "mobile", "session", "AUTH_401"],
    signatures: [
      "TokenExpiredError",
      "invalid ambient token",
      "AUTH_401",
      "ttl<=0.*skew",
    ],
    rootCause:
      "Skew guard applied as a hard rejection threshold rather than an early-refresh trigger.",
    recommendedFix:
      "Within the skew window, proactively refresh the token instead of throwing; only reject on true expiry.",
    linkedIncidentIds: ["INC-3120", "INC-4821"],
    confidence: 0.92,
    timesMatched: 3,
    createdAt: now,
    updatedAt: now,
    embedding: [0.9, 0.1, 0.05, 0.2, 0.8],
  },
  {
    id: "kp_upstream_timeout",
    kind: "fingerprint",
    title: "Upstream timeout budget shorter than downstream p99",
    description:
      "Caller timeout set below the upstream service's p99 latency guarantees 504s under load, " +
      "especially when the connection pool is simultaneously shrunk.",
    tags: ["network", "timeout", "504", "pool", "payments"],
    signatures: ["504", "Gateway Timeout", "ETIMEDOUT", "pool.*saturat"],
    rootCause:
      "Timeout/pool tuning optimized for cost ignored the upstream latency distribution.",
    recommendedFix:
      "Set caller timeout above upstream p99 (+ margin), restore pool headroom, add a circuit breaker.",
    linkedIncidentIds: ["INC-2044", "INC-4907"],
    confidence: 0.9,
    timesMatched: 4,
    createdAt: now,
    updatedAt: now,
    embedding: [0.1, 0.9, 0.2, 0.85, 0.1],
  },
  {
    id: "kp_flag_npe",
    kind: "fingerprint",
    title: "Feature flag reads optional field without null guard",
    description:
      "New code behind a feature flag dereferences a field that does not exist for all records " +
      "(e.g. legacy vs new users), producing NPEs after rollout.",
    tags: ["feature-flag", "npe", "undefined", "data", "500"],
    signatures: [
      "Cannot read properties of undefined",
      "TypeError",
      "feature flag",
    ],
    rootCause: "Missing optional chaining / fallback for records lacking the field.",
    recommendedFix:
      "Guard with optional chaining and a sensible fallback; add a backfill or migration if needed.",
    linkedIncidentIds: ["INC-4950"],
    confidence: 0.86,
    timesMatched: 2,
    createdAt: now,
    updatedAt: now,
    embedding: [0.2, 0.1, 0.9, 0.15, 0.3],
  },
  {
    id: "kp_query_logs_scoped",
    kind: "safe-query",
    title: "Scoped error-log fetch (bounded time + service + level)",
    description:
      "Always constrain log scans by service, level, and a bounded time window to avoid " +
      "expensive full-index scans on the observability backend.",
    tags: ["cloudwatch", "dynatrace", "cost", "logs"],
    signatures: [],
    queryTemplate:
      "service = '{{service}}' AND level >= 'error' AND timestamp BETWEEN '{{from}}' AND '{{to}}' LIMIT 500",
    linkedIncidentIds: [],
    confidence: 0.95,
    timesMatched: 12,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "kp_query_trace_by_error",
    kind: "safe-query",
    title: "Trace lookup by error correlation id",
    description:
      "Fetch a single trace by its correlation id rather than scanning all traces in a window.",
    tags: ["traces", "dynatrace", "cost"],
    signatures: [],
    queryTemplate: "traceId = '{{correlationId}}'",
    linkedIncidentIds: [],
    confidence: 0.97,
    timesMatched: 20,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "kp_anti_cdn",
    kind: "anti-pattern",
    title: "Blaming CDN cache warming for auth logouts",
    description:
      "CDN edge cache-warm logs frequently co-occur with auth incidents but are background " +
      "noise. Do not correlate cache warming with session invalidation.",
    tags: ["auth", "cdn", "false-positive"],
    signatures: ["cache warm", "cdn-edge"],
    rejectionReason:
      "Investigated in INC-3120; CDN warming runs on an unrelated schedule and never touches session state.",
    linkedIncidentIds: ["INC-3120"],
    confidence: 0.88,
    timesMatched: 5,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "kp_runbook_rollback",
    kind: "runbook",
    title: "Config-change rollback playbook",
    description:
      "When a recent config commit is the prime suspect, revert the specific keys, redeploy to a " +
      "canary, verify error rate recovery, then roll forward with the corrected values.",
    tags: ["deployment", "rollback", "config", "runbook"],
    signatures: [],
    recommendedFix:
      "1) Identify offending keys 2) Revert on canary 3) Watch error rate 5m 4) Roll forward fix",
    linkedIncidentIds: ["INC-2044", "INC-4907"],
    confidence: 0.9,
    timesMatched: 8,
    createdAt: now,
    updatedAt: now,
  },
];
