import type { AICompletionRequest, AICompletionResponse } from "@/lib/types";
import { BaseAIProvider } from "../provider";

/**
 * AWS Bedrock provider (BYOK).
 *
 * Bedrock's InvokeModel endpoint requires SigV4 request signing, which should be
 * performed server-side (or via a signing proxy) rather than exposing AWS
 * credentials in the browser. This provider therefore expects a `baseUrl`
 * pointing at a signing proxy that accepts the Anthropic-on-Bedrock body and
 * returns the standard Bedrock response shape.
 */
export class BedrockProvider extends BaseAIProvider {
  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    if (!this.config.baseUrl) {
      throw new Error(
        "Bedrock requires a SigV4 signing proxy URL (set baseUrl). Direct " +
          "browser access to Bedrock is unsupported for security reasons.",
      );
    }

    const res = await fetch(this.config.baseUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-model-id": this.config.model,
        "x-aws-region": this.config.region ?? "us-east-1",
      },
      body: JSON.stringify({
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: this.maxTokens(request),
        temperature: this.temperature(request),
        system: request.system,
        messages: [{ role: "user", content: request.prompt }],
      }),
    });

    if (!res.ok) {
      throw new Error(`Bedrock proxy error ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
      output?: string;
    };
    const text =
      data.output ??
      (data.content ?? [])
        .map((c) => (c.type === "text" ? c.text ?? "" : ""))
        .join("")
        .trim();

    return {
      text,
      model: this.config.model,
      provider: "bedrock",
      mocked: false,
    };
  }
}
