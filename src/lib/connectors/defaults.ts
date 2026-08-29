import type { ConnectorConfig } from "@/lib/types";

/**
 * Default connector configuration set shipped with the prototype.
 *
 * All connectors start in mock mode. Flipping `useMock` to false and supplying
 * credentials via the Settings BYOK store is all that's required to point a
 * category at a live provider (assuming a live adapter is registered).
 */
export const DEFAULT_CONNECTOR_CONFIGS: ConnectorConfig[] = [
  {
    id: "conn_telemetry_dynatrace",
    category: "telemetry",
    provider: "dynatrace",
    label: "Dynatrace",
    useMock: true,
    status: "connected",
    settings: { environmentUrl: "https://acme.live.dynatrace.com" },
    hasCredentials: false,
  },
  {
    id: "conn_telemetry_cloudwatch",
    category: "telemetry",
    provider: "cloudwatch",
    label: "AWS CloudWatch",
    useMock: true,
    status: "disconnected",
    settings: { region: "us-east-1" },
    hasCredentials: false,
  },
  {
    id: "conn_scm_github",
    category: "sourceControl",
    provider: "github",
    label: "GitHub",
    useMock: true,
    status: "connected",
    settings: { org: "acme" },
    hasCredentials: false,
  },
  {
    id: "conn_issues_jira",
    category: "issueTracker",
    provider: "jira",
    label: "Jira Cloud",
    useMock: true,
    status: "connected",
    settings: { site: "acme.atlassian.net", project: "INC" },
    hasCredentials: false,
  },
  {
    id: "conn_collab_slack",
    category: "collaboration",
    provider: "slack",
    label: "Slack",
    useMock: true,
    status: "connected",
    settings: { workspace: "acme-eng", defaultChannel: "incidents" },
    hasCredentials: false,
  },
  {
    id: "conn_kb_inmemory",
    category: "knowledgeBase",
    provider: "in-memory",
    label: "Knowledge Store",
    useMock: true,
    status: "connected",
    settings: {},
    hasCredentials: false,
  },
];
