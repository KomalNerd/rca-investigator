import type { AICompletionRequest, AICompletionResponse } from "@/lib/types";
import { BaseAIProvider } from "../provider";

/**
 * Anthropic Messages API provider (BYOK).
 *
 * Uses the browser-direct access header so a user's key can be exercised from
 * the client in the prototype. In production, proxy this through a server route
 * to keep the key server-side.
 */
export class AnthropicProvider extends BaseAIProvider {
  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    const apiKey = this.config.apiKey;
    if (!apiKey) throw new Error("Anthropic API key not configured");

    const res = await fetch(
      this.config.baseUrl ?? "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: this.config.model,
          max_tokens: this.maxTokens(request),
          temperature: this.temperature(request),
          system: request.system,
          messages: [{ role: "user", content: request.prompt }],
        }),
      },
    );

    if (!res.ok) {
      throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as {
      content: { type: string; text?: string }[];
      usage?: { input_tokens: number; output_tokens: number };
    };
    const text = data.content
      .map((c) => (c.type === "text" ? c.text ?? "" : ""))
      .join("")
      .trim();

    return {
      text,
      model: this.config.model,
      provider: "anthropic",
      mocked: false,
      usage: data.usage
        ? {
            inputTokens: data.usage.input_tokens,
            outputTokens: data.usage.output_tokens,
          }
        : undefined,
    };
  }
}
