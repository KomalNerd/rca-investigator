import type { AIProviderConfig } from "@/lib/types";
import type { AIProvider } from "./provider";
import { MockAIProvider } from "./providers/mock";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAIProvider } from "./providers/openai";
import { BedrockProvider } from "./providers/bedrock";

export type { AIProvider } from "./provider";
export { AI_MODELS, DEFAULT_AI_CONFIG, modelsForProvider } from "./models";

/**
 * Factory that resolves the correct provider implementation from config.
 * Falls back to the offline mock whenever a real provider has no API key so the
 * prototype never hard-fails.
 */
export function createAIProvider(config: AIProviderConfig): AIProvider {
  switch (config.provider) {
    case "anthropic":
      return config.apiKey
        ? new AnthropicProvider(config)
        : new MockAIProvider(config);
    case "openai":
      return config.apiKey
        ? new OpenAIProvider(config)
        : new MockAIProvider(config);
    case "bedrock":
      return config.baseUrl
        ? new BedrockProvider(config)
        : new MockAIProvider(config);
    case "mock":
    default:
      return new MockAIProvider(config);
  }
}
