/**
 * Prompt templates for each agent skill.
 *
 * Design: every skill first computes a fully-formed, human-readable analysis
 * *draft* from real evidence, then passes it as the `prompt`. Live models are
 * instructed (via `system`) to refine that draft into a crisp narrative; the
 * offline mock provider returns the draft verbatim. This keeps the platform
 * deterministic and functional without an API key, while still exercising the
 * provider SDK when a key is present.
 */

import type {
  CommitDiff,
  EvidenceAnchor,
  EvidenceBundle,
  Hypothesis,
  IssueTicket,
} from "@/lib/types";

export interface PromptTemplate {
  system: string;
  prompt: string;
}

const SHARED_STYLE =
  "You are a senior SRE assisting a production incident investigation. " +
  "Be precise, cite concrete evidence, and never invent data. " +
  "Refine the following analysis into a clear, well-structured summary without " +
  "changing any facts.";

export function anchorDiscoveryPrompt(
  ticket: IssueTicket,
  draftNarrative: string,
): PromptTemplate {
  return {
    system:
      SHARED_STYLE +
      " Task: Evidence Anchor Discovery — extract customer ids, time window, " +
      "environment, and error signatures from a freeform ticket.",
    prompt:
      `Ticket ${ticket.key}: ${ticket.title}\n\n${draftNarrative}`,
  };
}

export function telemetryPrompt(
  anchor: EvidenceAnchor,
  draftNarrative: string,
): PromptTemplate {
  return {
    system:
      SHARED_STYLE +
      " Task: Telemetry Correlation — synthesize logs/traces/metrics across " +
      "service boundaries and separate signal from noise.",
    prompt: `Anchor service: ${anchor.service ?? "unknown"}\n\n${draftNarrative}`,
  };
}

export function codeAnalysisPrompt(
  commits: CommitDiff[],
  draftNarrative: string,
): PromptTemplate {
  return {
    system:
      SHARED_STYLE +
      " Task: Code & Commit Analysis — correlate recent changes with the " +
      "observed failure and rank suspects.",
    prompt: `Reviewed ${commits.length} recent commit(s).\n\n${draftNarrative}`,
  };
}

export function rcaPrompt(
  evidence: EvidenceBundle,
  hypotheses: Hypothesis[],
  draftNarrative: string,
): PromptTemplate {
  return {
    system:
      SHARED_STYLE +
      " Task: RCA — evaluate confirmed vs rejected hypotheses using historical " +
      "engineering patterns and produce a root-cause statement with confidence.",
    prompt:
      `Evidence bundle ${evidence.id} with ${hypotheses.length} hypotheses.\n\n${draftNarrative}`,
  };
}

export function prDrafterPrompt(
  suspectFile: string,
  draftNarrative: string,
): PromptTemplate {
  return {
    system:
      SHARED_STYLE +
      " Task: PR Drafting — synthesize a minimal, safe fix and write a clear PR " +
      "description referencing the RCA. Do not include unrelated changes.",
    prompt: `Target file: ${suspectFile}\n\n${draftNarrative}`,
  };
}
