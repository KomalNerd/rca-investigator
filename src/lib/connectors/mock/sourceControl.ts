import type {
  BlameLine,
  CommitDiff,
  PullRequest,
  PullRequestDraft,
  TimeRange,
} from "@/lib/types";
import { createId, sleep } from "@/lib/utils";
import { INCIDENT_SCENARIOS } from "@/lib/data/incidents";
import { BaseAdapter } from "../base";
import type { ISourceControlAdapter } from "../interfaces";

/**
 * Mock source-control adapter — models a GitHub/GitLab/Bitbucket style API.
 * `createPullRequest` returns a synthetic PR object so the UI can render a
 * "created" state without touching a live VCS.
 */
export class MockSourceControlAdapter
  extends BaseAdapter
  implements ISourceControlAdapter
{
  readonly category = "sourceControl" as const;

  async getRecentDiffs(
    repo: string,
    _branch: string,
    timeWindow: TimeRange,
  ): Promise<CommitDiff[]> {
    await sleep(300);
    const from = new Date(timeWindow.from).getTime();
    const to = new Date(timeWindow.to).getTime();
    // Recent diffs = commits landed shortly BEFORE the incident window are the
    // usual suspects, so widen the lower bound by 2h.
    const lower = from - 1000 * 60 * 60 * 2;
    const commits = INCIDENT_SCENARIOS.filter((s) => s.repo === repo).flatMap(
      (s) => s.commits,
    );
    return commits
      .filter((c) => {
        const ts = new Date(c.timestamp).getTime();
        return ts >= lower && ts <= to;
      })
      .sort((a, b) => (b.suspicionScore ?? 0) - (a.suspicionScore ?? 0));
  }

  async blameFile(filePath: string, commitHash: string): Promise<BlameLine[]> {
    await sleep(150);
    const commit = INCIDENT_SCENARIOS.flatMap((s) => s.commits).find(
      (c) => c.sha === commitHash,
    );
    const author = commit?.author ?? "unknown";
    const ts = commit?.timestamp ?? new Date().toISOString();
    return filePath
      ? [
          {
            lineNumber: 42,
            content: "// last touched by the implicated commit",
            sha: commitHash,
            author,
            timestamp: ts,
          },
        ]
      : [];
  }

  async createPullRequest(draft: PullRequestDraft): Promise<PullRequest> {
    await sleep(500);
    const number = Math.floor(1000 + Math.random() * 9000);
    return {
      ...draft,
      id: createId("pr"),
      number,
      url: `https://github.com/${draft.repo}/pull/${number}`,
      state: "draft",
      createdAt: new Date().toISOString(),
    };
  }
}
