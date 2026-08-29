import type { AIModelOption, AIProviderConfig } from "@/lib/types";

/** Catalog of selectable models per provider (BYOK). */
export const AI_MODELS: AIModelOption[] = [
  {
    id: "claude-3-5-sonnet-latest",
    label: "Claude 3.5 Sonnet",
    provider: "anthropic",
    contextWindow: 200_000,
  },
  {
    id: "claude-3-5-haiku-latest",
    label: "Claude 3.5 Haiku",
    provider: "anthropic",
    contextWindow: 200_000,
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    contextWindow: 128_000,
  },
  {
    id: "gpt-4o-mini",
    label: "GPT-4o mini",
    provider: "openai",
    contextWindow: 128_000,
  },
  {
    id: "anthropic.claude-3-5-sonnet-20241022-v2:0",
    label: "Bedrock · Claude 3.5 Sonnet",
    provider: "bedrock",
    contextWindow: 200_000,
  },
  {
    id: "mock-analyst",
    label: "Built-in Mock Analyst (offline)",
    provider: "mock",
    contextWindow: 32_000,
  },
];

export function modelsForProvider(
  provider: AIProviderConfig["provider"],
): AIModelOption[] {
  return AI_MODELS.filter((m) => m.provider === provider);
}

export const DEFAULT_AI_CONFIG: AIProviderConfig = {
  provider: "mock",
  model: "mock-analyst",
  temperature: 0.2,
  maxTokens: 1500,
};
