import type { AICompletionRequest, AICompletionResponse } from "@/lib/types";
import { sleep } from "@/lib/utils";
import { BaseAIProvider } from "../provider";

/**
 * Deterministic offline provider.
 *
 * Agent skills build a fully-formed analysis draft and pass it as the prompt.
 * The mock provider returns that draft verbatim so the entire workflow runs with
 * no API key. Live providers instead refine/polish the same draft.
 */
export class MockAIProvider extends BaseAIProvider {
  async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
    await sleep(400);
    return {
      text: request.prompt.trim(),
      model: this.config.model,
      provider: "mock",
      mocked: true,
      usage: {
        inputTokens: Math.ceil(request.prompt.length / 4),
        outputTokens: Math.ceil(request.prompt.length / 4),
      },
    };
  }
}
