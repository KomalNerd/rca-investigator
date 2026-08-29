import type { AgentSkill } from "./types";
import { anchorDiscoverySkill } from "./skills/anchorDiscovery";
import { telemetryCorrelatorSkill } from "./skills/telemetryCorrelator";
import { codeAnalyzerSkill } from "./skills/codeAnalyzer";
import { rcaEngineSkill } from "./skills/rcaEngine";
import { prDrafterSkill } from "./skills/prDrafter";

/**
 * Pluggable skills registry. New skills can be appended here without touching
 * the pipeline; the pipeline references skills by id.
 */
export const SKILLS: AgentSkill[] = [
  anchorDiscoverySkill,
  telemetryCorrelatorSkill,
  codeAnalyzerSkill,
  rcaEngineSkill,
  prDrafterSkill,
];

export const SKILL_REGISTRY: Record<string, AgentSkill> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s]),
);

export {
  anchorDiscoverySkill,
  telemetryCorrelatorSkill,
  codeAnalyzerSkill,
  rcaEngineSkill,
  prDrafterSkill,
};
