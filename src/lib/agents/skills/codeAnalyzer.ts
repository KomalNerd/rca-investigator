import type { CommitDiff, EvidenceRef } from "@/lib/types";
import { createId } from "@/lib/utils";
import { getScenarioByTicketId } from "@/lib/data/incidents";
import { codeAnalysisPrompt } from "../prompts";
import type { AgentSkill, SkillContext } from "../types";

/**
 * Code & Commit Analyzer Skill — inspects recent commits in the implicated repo
 * around the incident window, ranks them by suspicion, and links the top suspect
 * back into the evidence bundle as a correlation.
 */
export const codeAnalyzerSkill: AgentSkill<CommitDiff[]> = {
  id: "code-analyzer",
  name: "Code & Commit Analyzer",
  description:
    "Inspects recent commits/PRs around the blast radius to correlate code changes with errors.",
  stage: "evidence",

  async run(ctx: SkillContext): Promise<CommitDiff[]> {
    const evidence = ctx.investigation.evidence;
    const anchor = ctx.investigation.anchor;
    if (!evidence || !anchor) {
      throw new Error("Code analysis requires an evidence bundle and anchor");
    }

    const scm = ctx.connectors.sourceControl();
    const scenario = getScenarioByTicketId(ctx.investigation.ticket.id);
    const repo = scenario?.repo ?? `acme/${anchor.service}`;
    const branch = scenario?.branch ?? "main";

    ctx.emit(`Scanning recent diffs in ${repo}@${branch} around the window`);
    const commits = await scm.getRecentDiffs(repo, branch, anchor.timeWindow);
    ctx.emit(`Found ${commits.length} candidate commit(s)`);

    const ranked = [...commits].sort(
      (a, b) => (b.suspicionScore ?? 0) - (a.suspicionScore ?? 0),
    );

    ranked.slice(0, 3).forEach((c) => {
      ctx.emit(
        `Suspect ${c.sha} by ${c.author} — "${c.message}" (score ${(c.suspicionScore ?? 0).toFixed(2)})`,
      );
    });

    // Enrich the evidence bundle with commits + a correlation for the top suspect.
    evidence.commits = ranked;
    const top = ranked[0];
    if (top) {
      const refs: EvidenceRef[] = [
        {
          kind: "commit",
          id: top.sha,
          label: `${top.sha} · ${top.author}`,
          excerpt: top.message,
        },
      ];
      const firstErrorLog = evidence.logs.find(
        (l) => l.level === "error" || l.level === "fatal",
      );
      if (firstErrorLog) {
        refs.push({
          kind: "log",
          id: firstErrorLog.id,
          label: "first error",
          excerpt: firstErrorLog.message,
        });
      }
      evidence.correlations.push({
        id: createId("corr"),
        summary: `Commit ${top.sha} ("${top.message}") landed just before the error onset and touches ${top.filesChanged.join(", ")}`,
        strength: top.suspicionScore ?? 0.7,
        refs,
      });
    }

    const draft = buildCodeNarrative(ranked);
    const { system, prompt } = codeAnalysisPrompt(ranked, draft);
    await ctx.ai.complete({ system, prompt });

    return ranked;
  },
};

function buildCodeNarrative(commits: CommitDiff[]): string {
  if (!commits.length) return "No recent commits found in the incident window.";
  const top = commits[0];
  return [
    `Reviewed ${commits.length} recent commit(s) in the incident window.`,
    `Prime suspect: ${top.sha} by ${top.author} — "${top.message}" (+${top.additions}/-${top.deletions} in ${top.filesChanged.join(", ")}).`,
    `Suspicion score ${(top.suspicionScore ?? 0).toFixed(2)} based on temporal proximity and touched files.`,
  ].join(" ");
}
