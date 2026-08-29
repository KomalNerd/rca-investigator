import type { AIProvider } from "@/lib/ai";
import type { ConnectorManager } from "@/lib/connectors";
import type { Investigation, InvestigationStage } from "@/lib/types";

/**
 * Execution context handed to every skill. Skills read from `investigation`
 * (already populated by prior stages), pull fresh data through `connectors`,
 * generate narrative via `ai`, and stream progress lines through `emit`.
 */
export interface SkillContext {
  investigation: Investigation;
  connectors: ConnectorManager;
  ai: AIProvider;
  /** Stream a detail line into the current activity's timeline. */
  emit: (detail: string) => void;
}

/**
 * A discrete investigation action. Skills are pluggable: the registry can be
 * extended with new skills without touching the pipeline.
 */
export interface AgentSkill<TResult = unknown> {
  id: string;
  name: string;
  description: string;
  /** The stage this skill advances the investigation to on success. */
  stage: InvestigationStage;
  run(ctx: SkillContext): Promise<TResult>;
}
