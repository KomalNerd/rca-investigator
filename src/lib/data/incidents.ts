/**
 * Mock incident scenarios.
 *
 * Each scenario is a self-contained, realistic production incident with a Jira
 * ticket plus the telemetry, traces, metrics, and VCS history a real
 * investigation would surface. The mock adapters read from these fixtures so the
 * full end-to-end workflow can be exercised without any live accounts.
 */

import type {
  CommitDiff,
  EvidenceAnchor,
  IssueTicket,
  LogEntry,
  MetricsSummary,
  Trace,
} from "@/lib/types";

export interface IncidentScenario {
  id: string;
  service: string;
  repo: string;
  branch: string;
  ticket: IssueTicket;
  logs: LogEntry[];
  traces: Trace[];
  metrics: MetricsSummary;
  commits: CommitDiff[];
  /** Ground-truth anchor used as a deterministic fallback for the mock AI. */
  expectedAnchor: EvidenceAnchor;
  /** The file the PR drafter should target. */
  suspectFile: string;
  /** A realistic unified diff representing the fix. */
  fixDiff: string;
}

// A fixed base time so fixtures are deterministic across renders.
const BASE = new Date("2026-08-28T14:00:00.000Z").getTime();
const at = (offsetSeconds: number): string =>
  new Date(BASE + offsetSeconds * 1000).toISOString();

// ---------------------------------------------------------------------------
// Scenario 1 — Ambient token expiration on the mobile app (auth)
// ---------------------------------------------------------------------------

const tokenScenario: IncidentScenario = {
  id: "INC-4821",
  service: "auth-gateway",
  repo: "acme/mobile-bff",
  branch: "main",
  suspectFile: "src/auth/tokenRefresh.ts",
  ticket: {
    id: "INC-4821",
    key: "MOB-4821",
    source: "jira",
    title: "Mobile users randomly logged out after ~1h, cannot re-authenticate",
    description:
      "Multiple customers on iOS and Android report being kicked out of the app " +
      "roughly an hour into a session. After the logout, sign-in spins and eventually " +
      "shows 'Something went wrong'. Started around 14:05 UTC on Aug 28. Customer " +
      "cust_9931 and cust_8820 both hit it in production. Error toast references code " +
      "AUTH_401. Seems related to the ambient/session token. Web is unaffected.",
    reporter: "s.patel",
    assignee: "on-call-mobile",
    severity: "sev2",
    status: "In Progress",
    service: "auth-gateway",
    environment: "production",
    labels: ["mobile", "auth", "ios", "android", "customer-impact"],
    createdAt: at(600),
    updatedAt: at(1800),
    raw: { scenarioId: "INC-4821" },
  },
  expectedAnchor: {
    customerIds: ["cust_9931", "cust_8820"],
    correlationIds: ["trace-auth-7f3a", "trace-auth-9b21"],
    service: "auth-gateway",
    environment: "production",
    timeWindow: { from: at(0), to: at(3600) },
    errorSignatures: ["AUTH_401", "TokenExpiredError", "invalid ambient token"],
    affectedEndpoints: ["POST /v2/token/refresh", "GET /v2/session"],
    affectedPlatforms: ["ios", "android"],
    keywords: ["ambient token", "refresh", "expiration", "logout", "session"],
    confidence: 0.9,
    notes:
      "Freeform ticket pins the window to ~14:05 UTC, two customer ids, and the " +
      "AUTH_401 signature scoped to mobile only.",
  },
  logs: [
    {
      id: "log_t1",
      timestamp: at(305),
      level: "info",
      service: "auth-gateway",
      message: "token refresh requested customer=cust_9931 platform=ios",
      traceId: "trace-auth-7f3a",
      attributes: { endpoint: "POST /v2/token/refresh", customer: "cust_9931" },
    },
    {
      id: "log_t2",
      timestamp: at(305),
      level: "error",
      service: "auth-gateway",
      message:
        "TokenExpiredError: ambient token expired at 1756389900, now 1756389905 (skew guard rejected)",
      traceId: "trace-auth-7f3a",
      attributes: { code: "AUTH_401", customer: "cust_9931" },
    },
    {
      id: "log_t3",
      timestamp: at(306),
      level: "warn",
      service: "auth-gateway",
      message:
        "refresh window check failed: computed ttl=-4s (expected >0); returning invalid ambient token",
      traceId: "trace-auth-7f3a",
      attributes: { code: "AUTH_401" },
    },
    {
      id: "log_t4",
      timestamp: at(340),
      level: "error",
      service: "auth-gateway",
      message: "TokenExpiredError: invalid ambient token customer=cust_8820 platform=android",
      traceId: "trace-auth-9b21",
      attributes: { code: "AUTH_401", customer: "cust_8820" },
    },
    {
      id: "log_t5",
      timestamp: at(342),
      level: "info",
      service: "cdn-edge",
      message: "cache warm for /assets/logo.svg",
      falsePositive: true,
      attributes: { note: "unrelated background task" },
    },
    {
      id: "log_t6",
      timestamp: at(360),
      level: "error",
      service: "auth-gateway",
      message:
        "refresh loop aborted after 3 attempts; session invalidated code=AUTH_401 customer=cust_9931",
      traceId: "trace-auth-7f3a",
      attributes: { code: "AUTH_401", attempts: 3 },
    },
    {
      id: "log_t7",
      timestamp: at(361),
      level: "info",
      service: "web-frontend",
      message: "user navigated to /pricing",
      falsePositive: true,
    },
    {
      id: "log_t8",
      timestamp: at(400),
      level: "fatal",
      service: "auth-gateway",
      message:
        "session store eviction: forcing logout for 1,204 mobile sessions with negative ttl",
      attributes: { affected: 1204, platform: "mobile" },
    },
  ],
  traces: [
    {
      traceId: "trace-auth-7f3a",
      rootService: "mobile-bff",
      startTime: at(305),
      totalDurationMs: 812,
      status: "error",
      spans: [
        {
          spanId: "s1",
          service: "mobile-bff",
          operation: "POST /v2/token/refresh",
          startTime: at(305),
          durationMs: 812,
          status: "error",
          attributes: { "http.status_code": 401 },
        },
        {
          spanId: "s2",
          parentSpanId: "s1",
          service: "auth-gateway",
          operation: "validateAmbientToken",
          startTime: at(305),
          durationMs: 12,
          status: "error",
          attributes: { "error.type": "TokenExpiredError", ttl: -4 },
        },
        {
          spanId: "s3",
          parentSpanId: "s1",
          service: "auth-gateway",
          operation: "computeRefreshWindow",
          startTime: at(305),
          durationMs: 3,
          status: "error",
          attributes: { computedTtl: -4, clockSkewGuard: 5 },
        },
      ],
    },
  ],
  metrics: {
    errorRate: 0.37,
    p95LatencyMs: 840,
    throughputRpm: 5200,
    saturation: 0.42,
    series: [
      {
        id: "m_auth_err",
        name: "auth-gateway 401 rate",
        unit: "%",
        service: "auth-gateway",
        threshold: 5,
        points: [
          { timestamp: at(0), value: 0.4 },
          { timestamp: at(300), value: 3.1 },
          { timestamp: at(600), value: 28.9 },
          { timestamp: at(900), value: 37.2 },
          { timestamp: at(1200), value: 35.4 },
        ],
      },
    ],
  },
  commits: [
    {
      sha: "9f2c1ab",
      author: "d.nguyen",
      message: "auth: tighten ambient token clock-skew guard to 5s",
      timestamp: at(-3600),
      repo: "acme/mobile-bff",
      branch: "main",
      filesChanged: ["src/auth/tokenRefresh.ts"],
      additions: 14,
      deletions: 6,
      suspicionScore: 0.86,
      pullRequestUrl: "https://github.com/acme/mobile-bff/pull/2201",
      patch: [
        "diff --git a/src/auth/tokenRefresh.ts b/src/auth/tokenRefresh.ts",
        "@@ function computeRefreshWindow(token) {",
        "-  const skewGuardSec = 0;",
        "-  const ttl = token.expiresAt - now();",
        "+  const skewGuardSec = 5;",
        "+  // subtract skew guard BEFORE comparing, so tokens within 5s of expiry refresh early",
        "+  const ttl = token.expiresAt - now() - skewGuardSec;",
        "   if (ttl <= 0) {",
        "     throw new TokenExpiredError('invalid ambient token');",
        "   }",
      ].join("\n"),
    },
    {
      sha: "3a71dd0",
      author: "l.ferreira",
      message: "chore: bump analytics sdk",
      timestamp: at(-7200),
      repo: "acme/mobile-bff",
      branch: "main",
      filesChanged: ["package.json"],
      additions: 1,
      deletions: 1,
      suspicionScore: 0.05,
      patch: "diff --git a/package.json b/package.json\n- \"analytics\": \"2.3.0\"\n+ \"analytics\": \"2.3.1\"",
    },
  ],
  fixDiff: [
    "diff --git a/src/auth/tokenRefresh.ts b/src/auth/tokenRefresh.ts",
    "--- a/src/auth/tokenRefresh.ts",
    "+++ b/src/auth/tokenRefresh.ts",
    "@@ function computeRefreshWindow(token) {",
    "   const skewGuardSec = 5;",
    "-  // subtract skew guard BEFORE comparing, so tokens within 5s of expiry refresh early",
    "-  const ttl = token.expiresAt - now() - skewGuardSec;",
    "-  if (ttl <= 0) {",
    "-    throw new TokenExpiredError('invalid ambient token');",
    "+  const ttl = token.expiresAt - now();",
    "+  // Within the skew guard we should PROACTIVELY refresh, not reject the session.",
    "+  if (ttl <= 0) {",
    "+    throw new TokenExpiredError('invalid ambient token');",
    "+  }",
    "+  if (ttl <= skewGuardSec) {",
    "+    return { action: 'refresh', reason: 'within-skew-guard' };",
    "   }",
    "   return { action: 'reuse' };",
    " }",
  ].join("\n"),
};

// ---------------------------------------------------------------------------
// Scenario 2 — Upstream gateway timeout on checkout (network / backend)
// ---------------------------------------------------------------------------

const gatewayScenario: IncidentScenario = {
  id: "INC-4907",
  service: "checkout-api",
  repo: "acme/payments",
  branch: "main",
  suspectFile: "config/upstream.yaml",
  ticket: {
    id: "INC-4907",
    key: "PAY-4907",
    source: "jira",
    title: "Checkout failing with 504 Gateway Timeout during peak traffic",
    description:
      "Since the 15:20 UTC deploy on Aug 28, ~12% of checkout attempts fail with a " +
      "504 Gateway Timeout. Impact spikes under load. Errors reference upstream " +
      "'payment-processor'. Correlation id trace-pay-11c8 attached by a customer. " +
      "Production only. Revenue impacting — treat as urgent.",
    reporter: "m.oconnor",
    assignee: "on-call-payments",
    severity: "sev1",
    status: "In Progress",
    service: "checkout-api",
    environment: "production",
    labels: ["backend", "payments", "timeout", "revenue", "peak"],
    createdAt: at(5000),
    updatedAt: at(6200),
    raw: { scenarioId: "INC-4907" },
  },
  expectedAnchor: {
    customerIds: [],
    correlationIds: ["trace-pay-11c8"],
    service: "checkout-api",
    environment: "production",
    timeWindow: { from: at(4800), to: at(7200) },
    errorSignatures: ["504", "Gateway Timeout", "upstream timeout", "ETIMEDOUT"],
    affectedEndpoints: ["POST /checkout/confirm"],
    affectedPlatforms: ["backend"],
    keywords: ["gateway timeout", "payment-processor", "upstream", "deploy", "peak load"],
    confidence: 0.88,
    notes:
      "15:20 UTC deploy is a strong temporal anchor; 504 + payment-processor upstream " +
      "scopes the blast radius to checkout-api.",
  },
  logs: [
    {
      id: "log_g1",
      timestamp: at(5100),
      level: "error",
      service: "checkout-api",
      message:
        "upstream request to payment-processor timed out after 2000ms (ETIMEDOUT) trace=trace-pay-11c8",
      traceId: "trace-pay-11c8",
      attributes: { status: 504, upstream: "payment-processor", timeoutMs: 2000 },
    },
    {
      id: "log_g2",
      timestamp: at(5101),
      level: "error",
      service: "checkout-api",
      message: "504 Gateway Timeout returned to client for POST /checkout/confirm",
      traceId: "trace-pay-11c8",
      attributes: { status: 504 },
    },
    {
      id: "log_g3",
      timestamp: at(5150),
      level: "warn",
      service: "payment-processor",
      message: "queue depth 4,812 exceeds soft limit 2,000; p99 processing 3,400ms",
      attributes: { queueDepth: 4812, p99Ms: 3400 },
    },
    {
      id: "log_g4",
      timestamp: at(5200),
      level: "info",
      service: "recommendation-svc",
      message: "model refresh completed in 120ms",
      falsePositive: true,
    },
    {
      id: "log_g5",
      timestamp: at(5300),
      level: "error",
      service: "checkout-api",
      message:
        "upstream timeout budget exhausted; connection pool saturated (in-use 200/200)",
      attributes: { poolInUse: 200, poolMax: 200, upstream: "payment-processor" },
    },
  ],
  traces: [
    {
      traceId: "trace-pay-11c8",
      rootService: "checkout-api",
      startTime: at(5100),
      totalDurationMs: 2011,
      status: "error",
      spans: [
        {
          spanId: "p1",
          service: "checkout-api",
          operation: "POST /checkout/confirm",
          startTime: at(5100),
          durationMs: 2011,
          status: "error",
          attributes: { "http.status_code": 504 },
        },
        {
          spanId: "p2",
          parentSpanId: "p1",
          service: "checkout-api",
          operation: "callUpstream(payment-processor)",
          startTime: at(5100),
          durationMs: 2000,
          status: "error",
          attributes: { timeoutMs: 2000, "error.type": "ETIMEDOUT" },
        },
        {
          spanId: "p3",
          parentSpanId: "p2",
          service: "payment-processor",
          operation: "authorizeCharge",
          startTime: at(5100),
          durationMs: 3400,
          status: "error",
          attributes: { note: "exceeded caller timeout of 2000ms" },
        },
      ],
    },
  ],
  metrics: {
    errorRate: 0.12,
    p95LatencyMs: 2010,
    throughputRpm: 18400,
    saturation: 0.97,
    series: [
      {
        id: "m_pay_504",
        name: "checkout-api 504 rate",
        unit: "%",
        service: "checkout-api",
        threshold: 1,
        points: [
          { timestamp: at(4800), value: 0.2 },
          { timestamp: at(5100), value: 6.5 },
          { timestamp: at(5400), value: 12.1 },
          { timestamp: at(5700), value: 11.4 },
        ],
      },
      {
        id: "m_pay_pool",
        name: "upstream pool saturation",
        unit: "%",
        service: "checkout-api",
        threshold: 85,
        points: [
          { timestamp: at(4800), value: 61 },
          { timestamp: at(5100), value: 88 },
          { timestamp: at(5400), value: 100 },
          { timestamp: at(5700), value: 100 },
        ],
      },
    ],
  },
  commits: [
    {
      sha: "b7e40c2",
      author: "k.ito",
      message: "perf: drop upstream timeout to 2s and shrink pool to reduce cost",
      timestamp: at(4700),
      repo: "acme/payments",
      branch: "main",
      filesChanged: ["config/upstream.yaml"],
      additions: 3,
      deletions: 3,
      suspicionScore: 0.91,
      pullRequestUrl: "https://github.com/acme/payments/pull/889",
      patch: [
        "diff --git a/config/upstream.yaml b/config/upstream.yaml",
        "@@ payment-processor:",
        "-  timeoutMs: 8000",
        "-  pool:",
        "-    max: 400",
        "+  timeoutMs: 2000",
        "+  pool:",
        "+    max: 200",
      ].join("\n"),
    },
  ],
  fixDiff: [
    "diff --git a/config/upstream.yaml b/config/upstream.yaml",
    "--- a/config/upstream.yaml",
    "+++ b/config/upstream.yaml",
    "@@ payment-processor:",
    "-  timeoutMs: 2000",
    "-  pool:",
    "-    max: 200",
    "+  # payment-processor p99 under peak is ~3.4s; 2s budget guarantees timeouts.",
    "+  timeoutMs: 6000",
    "+  pool:",
    "+    max: 400",
    "+  circuitBreaker:",
    "+    enabled: true",
    "+    volumeThreshold: 50",
  ].join("\n"),
};

// ---------------------------------------------------------------------------
// Scenario 3 — Null pointer from unguarded feature flag payload (data)
// ---------------------------------------------------------------------------

const nullFlagScenario: IncidentScenario = {
  id: "INC-4950",
  service: "profile-service",
  repo: "acme/profile-service",
  branch: "main",
  suspectFile: "src/handlers/getProfile.ts",
  ticket: {
    id: "INC-4950",
    key: "PROF-4950",
    source: "jira",
    title: "Profile page 500s for subset of users after flag rollout",
    description:
      "After enabling the 'richProfile' feature flag at 16:10 UTC, a subset of users " +
      "get a 500 loading their profile. Sentry shows TypeError: Cannot read properties " +
      "of undefined (reading 'displayName'). Affects users without a legacy profile " +
      "record. Environment: production.",
    reporter: "a.khan",
    assignee: "on-call-platform",
    severity: "sev2",
    status: "Open",
    service: "profile-service",
    environment: "production",
    labels: ["backend", "feature-flag", "npe", "500"],
    createdAt: at(8000),
    updatedAt: at(8400),
    raw: { scenarioId: "INC-4950" },
  },
  expectedAnchor: {
    customerIds: [],
    correlationIds: [],
    service: "profile-service",
    environment: "production",
    timeWindow: { from: at(7800), to: at(9600) },
    errorSignatures: [
      "TypeError",
      "Cannot read properties of undefined",
      "displayName",
    ],
    affectedEndpoints: ["GET /profile/:id"],
    affectedPlatforms: ["backend"],
    keywords: ["feature flag", "richProfile", "null", "undefined", "legacy profile"],
    confidence: 0.84,
    notes: "Flag flip at 16:10 UTC + NPE on displayName narrows to getProfile handler.",
  },
  logs: [
    {
      id: "log_n1",
      timestamp: at(8010),
      level: "info",
      service: "flag-service",
      message: "flag 'richProfile' set to 100% in production",
      attributes: { flag: "richProfile", rollout: "100%" },
    },
    {
      id: "log_n2",
      timestamp: at(8050),
      level: "error",
      service: "profile-service",
      message:
        "TypeError: Cannot read properties of undefined (reading 'displayName') at getProfile.ts:42",
      attributes: { status: 500, endpoint: "GET /profile/:id" },
    },
    {
      id: "log_n3",
      timestamp: at(8060),
      level: "error",
      service: "profile-service",
      message: "unhandled rejection in getProfile handler; returning 500",
      attributes: { status: 500 },
    },
  ],
  traces: [
    {
      traceId: "trace-prof-55aa",
      rootService: "profile-service",
      startTime: at(8050),
      totalDurationMs: 34,
      status: "error",
      spans: [
        {
          spanId: "n1",
          service: "profile-service",
          operation: "GET /profile/:id",
          startTime: at(8050),
          durationMs: 34,
          status: "error",
          attributes: { "http.status_code": 500, "error.type": "TypeError" },
        },
      ],
    },
  ],
  metrics: {
    errorRate: 0.06,
    p95LatencyMs: 120,
    throughputRpm: 9100,
    saturation: 0.3,
    series: [
      {
        id: "m_prof_500",
        name: "profile-service 500 rate",
        unit: "%",
        service: "profile-service",
        threshold: 1,
        points: [
          { timestamp: at(7800), value: 0.1 },
          { timestamp: at(8100), value: 5.9 },
          { timestamp: at(8400), value: 6.2 },
        ],
      },
    ],
  },
  commits: [
    {
      sha: "c15aa93",
      author: "r.silva",
      message: "feat: richProfile reads legacy.displayName",
      timestamp: at(7600),
      repo: "acme/profile-service",
      branch: "main",
      filesChanged: ["src/handlers/getProfile.ts"],
      additions: 9,
      deletions: 2,
      suspicionScore: 0.83,
      pullRequestUrl: "https://github.com/acme/profile-service/pull/512",
      patch: [
        "diff --git a/src/handlers/getProfile.ts b/src/handlers/getProfile.ts",
        "@@ export async function getProfile(id) {",
        "   const user = await repo.find(id);",
        "+  if (flags.richProfile) {",
        "+    return { ...user, name: user.legacy.displayName };",
        "+  }",
        "   return user;",
      ].join("\n"),
    },
  ],
  fixDiff: [
    "diff --git a/src/handlers/getProfile.ts b/src/handlers/getProfile.ts",
    "--- a/src/handlers/getProfile.ts",
    "+++ b/src/handlers/getProfile.ts",
    "@@ export async function getProfile(id) {",
    "   const user = await repo.find(id);",
    "   if (flags.richProfile) {",
    "-    return { ...user, name: user.legacy.displayName };",
    "+    // Not every user has a legacy record; fall back safely.",
    "+    return { ...user, name: user.legacy?.displayName ?? user.name };",
    "   }",
    "   return user;",
  ].join("\n"),
};

export const INCIDENT_SCENARIOS: IncidentScenario[] = [
  tokenScenario,
  gatewayScenario,
  nullFlagScenario,
];

export function getScenarioByTicketId(ticketId: string): IncidentScenario | undefined {
  return INCIDENT_SCENARIOS.find(
    (s) => s.id === ticketId || s.ticket.id === ticketId || s.ticket.key === ticketId,
  );
}

export function getScenarioByService(service: string): IncidentScenario | undefined {
  return INCIDENT_SCENARIOS.find((s) => s.service === service);
}

export function listTickets(): IssueTicket[] {
  return INCIDENT_SCENARIOS.map((s) => s.ticket);
}
