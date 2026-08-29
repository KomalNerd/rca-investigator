import type { PullRequestDraft } from "@/lib/types";
import { getScenarioByTicketId } from "@/lib/data/incidents";
import { prDrafterPrompt } from "../prompts";
import type { AgentSkill, SkillContext } from "../types";

/**
 * PR Drafter Skill — synthesizes a minimal fix diff and a PR description that
 * references the RCA. It produces a draft only; creating the actual PR is a
 * separate, human-triggered action through the source-control adapter.
 */
export const prDrafterSkill: AgentSkill<PullRequestDraft> = {
  id: "pr-drafter",
  name: "PR Drafter",
  description: "Synthesizes the fix, generates a diff, and drafts a pull request.",
  stage: "resolution",

  async run(ctx: SkillContext): Promise<PullRequestDraft> {
    const rca = ctx.investigation.rca;
    const anchor = ctx.investigation.anchor;
    const evidence = ctx.investigation.evidence;
    if (!rca || !anchor) throw new Error("PR drafting requires an RCA report");

    const scenario = getScenarioByTicketId(ctx.investigation.ticket.id);
    const repo = scenario?.repo ?? evidence?.commits[0]?.repo ?? `acme/${anchor.service}`;
    const suspectFile = scenario?.suspectFile ?? evidence?.commits[0]?.filesChanged[0] ?? "src/index.ts";
    const baseBranch = scenario?.branch ?? "main";
    const ticketKey = ctx.investigation.ticket.key;
    const headBranch = `fix/${ticketKey.toLowerCase()}-${anchor.service}`;

    ctx.emit(`Synthesizing fix for ${suspectFile}`);
    const diff = scenario?.fixDiff ?? buildFallbackDiff(suspectFile);

    ctx.emit(`Drafting PR against ${repo}@${baseBranch}`);
    const description = buildPrDescription(ctx, suspectFile);

    const { system, prompt } = prDrafterPrompt(suspectFile, description);
    const ai = await ctx.ai.complete({ system, prompt });

    const draft: PullRequestDraft = {
      repo,
      baseBranch,
      headBranch,
      title: `fix(${anchor.service}): ${rca.rootCause.slice(0, 72)}`,
      description: ai.text || description,
      diff,
      labels: ["rca-generated", "needs-review", ...anchor.affectedPlatforms],
    };

    ctx.emit("PR draft ready for engineer review");
    return draft;
  },
};

function buildPrDescription(ctx: SkillContext, suspectFile: string): string {
  const { rca, ticket, anchor } = ctx.investigation;
  return [
    `## Summary`,
    rca?.summary ?? "",
    ``,
    `## Root cause`,
    rca?.rootCause ?? "",
    ``,
    `## Fix`,
    rca?.recommendedFix ?? "",
    `Targets \`${suspectFile}\`.`,
    ``,
    `## Impact`,
    rca?.impact ?? "",
    ``,
    `## Validation`,
    `- [ ] Regression test added`,
    `- [ ] Verified error rate recovers on canary`,
    ``,
    `## Preventive actions`,
    ...(rca?.preventiveActions.map((a) => `- ${a}`) ?? []),
    ``,
    `Resolves ${ticket?.key} · service \`${anchor?.service}\` · env \`${anchor?.environment}\``,
  ].join("\n");
}

function buildFallbackDiff(file: string): string {
  return [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@`,
    `- // implicated line`,
    `+ // guarded fix generated from RCA`,
  ].join("\n");
}
