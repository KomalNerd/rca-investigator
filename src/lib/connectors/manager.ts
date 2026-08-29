/**
 * ConnectorManager — central registry that resolves a typed adapter for each
 * connector category from a set of `ConnectorConfig`s.
 *
 * The manager decouples call sites (agent skills, UI) from concrete providers.
 * Adding a live provider is a matter of registering an adapter factory for its
 * `(category, provider)` pair; until then every category falls back to a mock.
 */

import type {
  ConnectorCategory,
  ConnectorConfig,
  ConnectorProviderId,
} from "@/lib/types";
import type {
  AnyAdapter,
  ICollaborationAdapter,
  IIssueTrackerAdapter,
  IKnowledgeBaseAdapter,
  ISourceControlAdapter,
  ITelemetryAdapter,
} from "./interfaces";
import { DEFAULT_CONNECTOR_CONFIGS } from "./defaults";
import { MockTelemetryAdapter } from "./mock/telemetry";
import { MockSourceControlAdapter } from "./mock/sourceControl";
import { MockIssueTrackerAdapter } from "./mock/issueTracker";
import { MockCollaborationAdapter } from "./mock/collaboration";
import { MockKnowledgeBaseAdapter } from "./mock/knowledgeBase";

type AdapterFactory = (config: ConnectorConfig) => AnyAdapter;

const MOCK_FACTORIES: Record<ConnectorCategory, AdapterFactory> = {
  telemetry: (c) => new MockTelemetryAdapter(c),
  sourceControl: (c) => new MockSourceControlAdapter(c),
  issueTracker: (c) => new MockIssueTrackerAdapter(c),
  collaboration: (c) => new MockCollaborationAdapter(c),
  knowledgeBase: (c) => new MockKnowledgeBaseAdapter(c),
};

export class ConnectorManager {
  private configs: ConnectorConfig[];
  /** Registry for live adapter factories keyed by `${category}:${provider}`. */
  private liveFactories = new Map<string, AdapterFactory>();

  constructor(configs: ConnectorConfig[] = DEFAULT_CONNECTOR_CONFIGS) {
    this.configs = configs.map((c) => ({ ...c }));
  }

  /** Register a live adapter factory (e.g. real GitHub REST implementation). */
  registerLive(
    category: ConnectorCategory,
    provider: ConnectorProviderId,
    factory: AdapterFactory,
  ): void {
    this.liveFactories.set(`${category}:${provider}`, factory);
  }

  getConfigs(): ConnectorConfig[] {
    return this.configs.map((c) => ({ ...c }));
  }

  getConfig(category: ConnectorCategory): ConnectorConfig | undefined {
    return this.configs.find((c) => c.category === category);
  }

  updateConfig(id: string, patch: Partial<ConnectorConfig>): void {
    this.configs = this.configs.map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    );
  }

  private build(category: ConnectorCategory): AnyAdapter {
    const config = this.getConfig(category);
    if (!config) {
      throw new Error(`No connector configured for category "${category}"`);
    }
    if (!config.useMock) {
      const key = `${category}:${config.provider}`;
      const live = this.liveFactories.get(key);
      if (live) return live(config);
      // No live adapter registered yet — fall back to mock so the prototype
      // keeps working. A production build would throw here instead.
      console.warn(
        `No live adapter registered for ${key}; falling back to mock data.`,
      );
    }
    return MOCK_FACTORIES[category](config);
  }

  telemetry(): ITelemetryAdapter {
    return this.build("telemetry") as ITelemetryAdapter;
  }

  sourceControl(): ISourceControlAdapter {
    return this.build("sourceControl") as ISourceControlAdapter;
  }

  issueTracker(): IIssueTrackerAdapter {
    return this.build("issueTracker") as IIssueTrackerAdapter;
  }

  collaboration(): ICollaborationAdapter {
    return this.build("collaboration") as ICollaborationAdapter;
  }

  knowledgeBase(): IKnowledgeBaseAdapter {
    return this.build("knowledgeBase") as IKnowledgeBaseAdapter;
  }
}

/** Shared default manager instance used by the agent pipeline. */
export const connectorManager = new ConnectorManager();
