/**
 * BaseAdapter — shared implementation for all connector adapters.
 *
 * Concrete adapters (mock or live) extend this to inherit config handling,
 * credential awareness, and a default health-check implementation. Live
 * adapters override the network-bound methods; mock adapters return fixtures.
 */

import type {
  ConnectorCategory,
  ConnectorConfig,
  ConnectorProviderId,
} from "@/lib/types";
import type { HealthCheckResult, IAdapter } from "./interfaces";

export abstract class BaseAdapter implements IAdapter {
  public readonly config: ConnectorConfig;

  /** Concrete adapters pin this to a literal category (e.g. "telemetry"). */
  abstract readonly category: ConnectorCategory;

  constructor(config: ConnectorConfig) {
    this.config = config;
  }

  get provider(): ConnectorProviderId {
    return this.config.provider;
  }

  get isMock(): boolean {
    return this.config.useMock;
  }

  /**
   * Default health check. Mock adapters are always "connected". Live adapters
   * should override this to actually probe the remote service, but the default
   * gives a sensible answer based on whether credentials are present.
   */
  async healthCheck(): Promise<HealthCheckResult> {
    const checkedAt = new Date().toISOString();
    if (this.isMock) {
      return {
        status: "connected",
        message: `Mock ${this.provider} adapter ready`,
        checkedAt,
      };
    }
    if (!this.config.hasCredentials) {
      return {
        status: "disconnected",
        message: `No credentials configured for ${this.provider}`,
        checkedAt,
      };
    }
    return {
      status: "connected",
      message: `${this.provider} reachable`,
      checkedAt,
    };
  }

  /** Helper used by live adapters to guard unimplemented network calls. */
  protected notImplemented(method: string): never {
    throw new Error(
      `${this.provider} adapter does not implement ${method}() yet. ` +
        `Enable mock mode or provide a live implementation.`,
    );
  }
}
