"use client";

import {
  CheckCircle2,
  ExternalLink,
  GitPullRequestArrow,
  Loader2,
  Wand2,
} from "lucide-react";
import type { Investigation, PullRequestDraft } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DiffViewer } from "./diff-viewer";

export function FixPrPanel({
  investigation,
  running,
  canDraft,
  onDraftPr,
  onUpdateDraft,
  onCreatePr,
}: {
  investigation: Investigation;
  running: boolean;
  canDraft: boolean;
  onDraftPr: () => void;
  onUpdateDraft: (patch: Partial<PullRequestDraft>) => void;
  onCreatePr: () => void;
}) {
  const { prDraft, pullRequest } = investigation;

  if (pullRequest) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
          <CheckCircle2 className="size-4" /> Pull request created
        </div>
        <p className="mt-1 text-sm text-zinc-300">{pullRequest.title}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          <Badge variant="success">{pullRequest.state}</Badge>
          <span className="font-mono">
            {pullRequest.repo} #{pullRequest.number}
          </span>
          <span>
            {pullRequest.headBranch} → {pullRequest.baseBranch}
          </span>
        </div>
        <a
          href={pullRequest.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-sm text-indigo-400 hover:underline"
        >
          <ExternalLink className="size-4" /> {pullRequest.url}
        </a>
        <div className="mt-4">
          <DiffViewer diff={pullRequest.diff} />
        </div>
      </div>
    );
  }

  if (!prDraft) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center">
        <GitPullRequestArrow className="mx-auto size-6 text-zinc-600" />
        <p className="mt-2 text-sm text-zinc-400">
          {canDraft
            ? "Accept a root-cause hypothesis, then generate a fix and draft PR."
            : "Complete RCA and accept a hypothesis to enable fix generation."}
        </p>
        <Button
          className="mt-4"
          onClick={onDraftPr}
          disabled={!canDraft || running}
        >
          {running ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Wand2 className="size-4" />
          )}
          Generate fix & draft PR
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="pr-title">PR title</Label>
        <Input
          id="pr-title"
          value={prDraft.title}
          onChange={(e) => onUpdateDraft({ title: e.target.value })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
        <span className="font-mono">{prDraft.repo}</span>
        <Badge variant="muted">
          {prDraft.headBranch} → {prDraft.baseBranch}
        </Badge>
        {prDraft.labels.map((l) => (
          <Badge key={l} variant="default">
            {l}
          </Badge>
        ))}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pr-desc">Description</Label>
        <Textarea
          id="pr-desc"
          value={prDraft.description}
          onChange={(e) => onUpdateDraft({ description: e.target.value })}
          className="min-h-[220px] font-mono text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <Label>Diff preview</Label>
        <DiffViewer diff={prDraft.diff} />
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCreatePr} disabled={running}>
          {running ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <GitPullRequestArrow className="size-4" />
          )}
          Create PR
        </Button>
      </div>
    </div>
  );
}
