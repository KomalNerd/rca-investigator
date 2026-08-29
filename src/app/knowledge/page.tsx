"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookMarked,
  Fingerprint,
  Search,
  ShieldAlert,
  TerminalSquare,
  Workflow,
} from "lucide-react";
import { ConnectorManager } from "@/lib/connectors";
import { useAppStore } from "@/lib/store/useAppStore";
import { useHydrated } from "@/lib/store/useHydrated";
import type { KnowledgePattern, KnowledgePatternKind } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatConfidence } from "@/lib/utils";

const KIND_META: Record<
  KnowledgePatternKind,
  { label: string; icon: typeof Fingerprint; variant: "brand" | "info" | "danger" | "success" }
> = {
  fingerprint: { label: "Fingerprint", icon: Fingerprint, variant: "brand" },
  "safe-query": { label: "Safe Query", icon: TerminalSquare, variant: "info" },
  "anti-pattern": { label: "Anti-pattern", icon: ShieldAlert, variant: "danger" },
  runbook: { label: "Runbook", icon: Workflow, variant: "success" },
};

const FILTERS: { id: "all" | KnowledgePatternKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fingerprint", label: "Fingerprints" },
  { id: "safe-query", label: "Safe Queries" },
  { id: "anti-pattern", label: "Anti-patterns" },
  { id: "runbook", label: "Runbooks" },
];

export default function KnowledgeHubPage() {
  const hydrated = useHydrated();
  const connectors = useAppStore((s) => s.connectors);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [selected, setSelected] = useState<KnowledgePattern | null>(null);

  const { data: patterns, isLoading } = useQuery({
    queryKey: ["knowledge-patterns", connectors],
    queryFn: () => new ConnectorManager(connectors).knowledgeBase().listPatterns(),
    enabled: hydrated,
  });

  const filtered = useMemo(() => {
    return (patterns ?? [])
      .filter((p) => (filter === "all" ? true : p.kind === filter))
      .filter((p) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [patterns, filter, query]);

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <div className="flex items-center gap-2">
        <BookMarked className="size-5 text-indigo-400" />
        <h1 className="text-xl font-semibold text-zinc-100">Knowledge Hub</h1>
      </div>
      <p className="mt-1 text-sm text-zinc-400">
        Validated root-cause patterns, safe query templates, debunked anti-patterns, and runbooks.
        The store grows every time an engineer validates an RCA.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patterns, tags, signatures"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={filter === f.id ? "default" : "outline"}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {!hydrated || isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))
        ) : filtered.length ? (
          filtered.map((p) => (
            <PatternCard key={p.id} pattern={p} onClick={() => setSelected(p)} />
          ))
        ) : (
          <div className="col-span-full rounded-xl border border-dashed border-zinc-800 p-10 text-center text-sm text-zinc-500">
            No patterns match your search.
          </div>
        )}
      </div>

      <PatternDialog
        pattern={selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </div>
  );
}

function PatternCard({
  pattern,
  onClick,
}: {
  pattern: KnowledgePattern;
  onClick: () => void;
}) {
  const meta = KIND_META[pattern.kind];
  const Icon = meta.icon;
  return (
    <button onClick={onClick} className="text-left">
      <Card className="h-full transition-colors hover:border-zinc-700 hover:bg-zinc-900/40">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <Badge variant={meta.variant}>
              <Icon className="size-3" /> {meta.label}
            </Badge>
            <span className="text-[11px] text-zinc-500">
              {formatConfidence(pattern.confidence)}
            </span>
          </div>
          <h3 className="mt-2 line-clamp-2 text-sm font-medium text-zinc-100">
            {pattern.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
            {pattern.description}
          </p>
          <div className="mt-3 flex flex-wrap gap-1">
            {pattern.tags.slice(0, 4).map((t) => (
              <Badge key={t} variant="muted">
                {t}
              </Badge>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
            <span>matched {pattern.timesMatched}×</span>
            <span>{pattern.linkedIncidentIds.length} linked incident(s)</span>
          </div>
        </CardContent>
      </Card>
    </button>
  );
}

function PatternDialog({
  pattern,
  onOpenChange,
}: {
  pattern: KnowledgePattern | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!pattern) return null;
  const meta = KIND_META[pattern.kind];
  return (
    <Dialog open={!!pattern} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant={meta.variant}>{meta.label}</Badge>
            <Badge variant="muted">{formatConfidence(pattern.confidence)} confidence</Badge>
          </div>
          <DialogTitle>{pattern.title}</DialogTitle>
          <DialogDescription>{pattern.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          {pattern.rootCause && (
            <DetailRow label="Root cause">{pattern.rootCause}</DetailRow>
          )}
          {pattern.recommendedFix && (
            <DetailRow label="Recommended fix">{pattern.recommendedFix}</DetailRow>
          )}
          {pattern.rejectionReason && (
            <DetailRow label="Why it's a dead end">{pattern.rejectionReason}</DetailRow>
          )}
          {pattern.queryTemplate && (
            <DetailRow label="Query template">
              <pre className="overflow-x-auto rounded-md border border-zinc-800 bg-zinc-950 p-2 font-mono text-xs text-emerald-300">
                {pattern.queryTemplate}
              </pre>
            </DetailRow>
          )}
          {pattern.signatures.length > 0 && (
            <DetailRow label="Signatures">
              <div className="flex flex-wrap gap-1">
                {pattern.signatures.map((s) => (
                  <code
                    key={s}
                    className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300"
                  >
                    {s}
                  </code>
                ))}
              </div>
            </DetailRow>
          )}
          <DetailRow label="Tags">
            <div className="flex flex-wrap gap-1">
              {pattern.tags.map((t) => (
                <Badge key={t} variant="muted">
                  {t}
                </Badge>
              ))}
            </div>
          </DetailRow>
          <DetailRow label="Linked incidents">
            {pattern.linkedIncidentIds.length ? (
              <div className="flex flex-wrap gap-1.5">
                {pattern.linkedIncidentIds.map((iId) => (
                  <span
                    key={iId}
                    className={cn(
                      "rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300",
                    )}
                  >
                    {iId}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-zinc-500">None yet</span>
            )}
          </DetailRow>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </div>
      <div className="leading-relaxed text-zinc-300">{children}</div>
    </div>
  );
}
