import type { AICompletionRequest, AICompletionResponse } from "@/lib/types";
import { BaseAIProvider } from "../provider";

/** OpenAI Chat Completions provider (BYOK). */
export class OpenAIProvider extends BaseAIProvider {
  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    const apiKey = this.config.apiKey;
    if (!apiKey) throw new Error("OpenAI API key not configured");

    const res = await fetch(
      this.config.baseUrl ?? "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          temperature: this.temperature(request),
          max_tokens: this.maxTokens(request),
          response_format: request.json ? { type: "json_object" } : undefined,
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.prompt },
          ],
        }),
      },
    );

    if (!res.ok) {
      throw new Error(`OpenAI API error ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as {
      choices: { message: { content: string } }[];
      usage?: { prompt_tokens: number; completion_tokens: number };
    };

    return {
      text: (data.choices[0]?.message?.content ?? "").trim(),
      model: this.config.model,
      provider: "openai",
      mocked: false,
      usage: data.usage
        ? {
            inputTokens: data.usage.prompt_tokens,
            outputTokens: data.usage.completion_tokens,
          }
        : undefined,
    };
  }
}
