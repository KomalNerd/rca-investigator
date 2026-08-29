/**
 * Modular AI Provider SDK.
 *
 * A single `AIProvider` contract abstracts Anthropic, OpenAI, AWS Bedrock, and a
 * deterministic offline mock behind one `complete()` method. The rest of the
 * platform (agent skills) depends only on this interface, so switching providers
 * is a pure configuration change (BYOK) with no call-site edits.
 */

import type {
  AICompletionRequest,
  AICompletionResponse,
  AIProviderConfig,
} from "@/lib/types";

export interface AIProvider {
  readonly config: AIProviderConfig;
  complete(request: AICompletionRequest): Promise<AICompletionResponse>;
}

export abstract class BaseAIProvider implements AIProvider {
  readonly config: AIProviderConfig;
  constructor(config: AIProviderConfig) {
    this.config = config;
  }
  abstract complete(request: AICompletionRequest): Promise<AICompletionResponse>;

  protected temperature(req: AICompletionRequest): number {
    return req.temperature ?? this.config.temperature;
  }
  protected maxTokens(req: AICompletionRequest): number {
    return req.maxTokens ?? this.config.maxTokens;
  }
}
