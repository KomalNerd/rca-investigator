"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  Send,
} from "lucide-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useHydrated } from "@/lib/store/useHydrated";
import { TicketHeader } from "@/components/investigation/ticket-header";
import { InvestigationStepper } from "@/components/investigation/stepper";
import { ActivityTimeline } from "@/components/investigation/activity-timeline";
import { EvidenceExplorer } from "@/components/investigation/evidence-explorer";
import { RcaBoard } from "@/components/investigation/rca-board";
import { FixPrPanel } from "@/components/investigation/pr-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function InvestigationStudioPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const hydrated = useHydrated();

  const investigation = useAppStore((s) => s.investigations[id]);
  const running = useAppStore((s) => !!s.running[id]);
  const {
    runTriage,
    rerunRca,
    draftPr,
    updatePrDraft,
    createPr,
    validateHypothesis,
    storeValidatedRca,
    shareRca,
  } = useAppStore();

  const [tab, setTab] = useState("evidence");
  const [shared, setShared] = useState(false);

  const accepted = useMemo(
    () => investigation?.rca?.acceptedHypothesisId,
    [investigation?.rca?.acceptedHypothesisId],
  );

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-40" />
        <Skeleton className="h-12" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!investigation) {
    return (
      <div className="mx-auto max-w-2xl p-10 text-center">
        <p className="text-sm text-zinc-400">Investigation not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/investigations">
            <ArrowLeft className="size-4" /> Back to investigations
          </Link>
        </Button>
      </div>
    );
  }

  const { evidence, rca } = investigation;

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6 lg:p-8">
      <Link
        href="/investigations"
        className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300"
      >
        <ArrowLeft className="size-3.5" /> Investigations
      </Link>

      <TicketHeader
        investigation={investigation}
        running={running}
        onRunTriage={() => runTriage(id)}
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <InvestigationStepper stage={investigation.stage} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="evidence">Evidence Bundle</TabsTrigger>
              <TabsTrigger value="rca">RCA & Hypotheses</TabsTrigger>
              <TabsTrigger value="fix">Fix & PR</TabsTrigger>
            </TabsList>

            <TabsContent value="evidence">
              {evidence ? (
                <EvidenceExplorer evidence={evidence} />
              ) : (
                <EmptyState label="Run automated triage to collect logs, traces, metrics, and correlate recent commits." />
              )}
            </TabsContent>

            <TabsContent value="rca">
              {rca ? (
                <>
                  <RcaBoard
                    rca={rca}
                    running={running}
                    onValidate={(hId, decision, comment) =>
                      validateHypothesis(id, hId, decision, comment)
                    }
                    onRerun={() => rerunRca(id)}
                  />
                  {accepted && (
                    <div className="mt-4 flex flex-col gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2 text-sm text-emerald-300">
                        <CheckCircle2 className="size-4" />
                        Hypothesis validated. Proceed to generate a fix.
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await shareRca(id);
                            setShared(true);
                          }}
                        >
                          <Send className="size-3.5" />
                          {shared ? "Shared to Jira & Slack" : "Share to Jira & Slack"}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            draftPr(id);
                            setTab("fix");
                          }}
                          disabled={running}
                        >
                          Generate fix & PR
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <EmptyState label="Root cause analysis appears here after triage. Hypotheses are ranked with evidence links for you to accept or reject." />
              )}
            </TabsContent>

            <TabsContent value="fix">
              <FixPrPanel
                investigation={investigation}
                running={running}
                canDraft={!!accepted}
                onDraftPr={() => draftPr(id)}
                onUpdateDraft={(patch) => updatePrDraft(id, patch)}
                onCreatePr={() => createPr(id)}
              />
              {investigation.pullRequest && investigation.status !== "closed" && (
                <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
                  <span className="text-sm text-zinc-400">
                    Close the loop: store this validated RCA as a reusable pattern.
                  </span>
                  <Button size="sm" variant="success" onClick={() => storeValidatedRca(id)}>
                    <BookmarkPlus className="size-3.5" /> Save to Knowledge Base
                  </Button>
                </div>
              )}
              {investigation.status === "closed" && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-300">
                  <CheckCircle2 className="size-4" /> Investigation closed and pattern
                  saved to the Knowledge Hub.
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <div className="lg:col-span-1">
          <Card className="lg:sticky lg:top-4">
            <CardHeader>
              <CardTitle>Agent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline activities={investigation.activities} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center text-sm text-zinc-500">
      {label}
    </div>
  );
}
