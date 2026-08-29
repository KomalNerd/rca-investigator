"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  FolderSearch,
  Radar,
} from "lucide-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useHydrated } from "@/lib/store/useHydrated";
import { InvestigationCard } from "@/components/investigation/investigation-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SEED_KNOWLEDGE_PATTERNS } from "@/lib/data/knowledge";

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Radar;
  label: string;
  value: number | string;
  tone: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className={`flex size-10 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="size-5" />
        </div>
        <div>
          <div className="text-xl font-semibold text-zinc-100">{value}</div>
          <div className="text-xs text-zinc-500">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const hydrated = useHydrated();
  const order = useAppStore((s) => s.order);
  const byId = useAppStore((s) => s.investigations);
  const investigations = useMemo(
    () => order.map((id) => byId[id]).filter(Boolean),
    [order, byId],
  );

  const open = investigations.filter((i) => i && i.status !== "closed");
  const awaiting = investigations.filter((i) => i && i.status === "validation");
  const closed = investigations.filter((i) => i && i.status === "closed");
  const recent = [...investigations]
    .filter(Boolean)
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-zinc-100">Investigation Dashboard</h1>
        <p className="text-sm text-zinc-400">
          Automate evidence collection, correlation, RCA, and PR fixes — with a human in the loop.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {hydrated ? (
          <>
            <Stat icon={Radar} label="Active investigations" value={open.length} tone="bg-indigo-600/15 text-indigo-300" />
            <Stat icon={AlertTriangle} label="Awaiting validation" value={awaiting.length} tone="bg-amber-600/15 text-amber-300" />
            <Stat icon={CheckCircle2} label="Resolved / closed" value={closed.length} tone="bg-emerald-600/15 text-emerald-300" />
            <Stat icon={BookMarked} label="Knowledge patterns" value={SEED_KNOWLEDGE_PATTERNS.length} tone="bg-sky-600/15 text-sky-300" />
          </>
        ) : (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[74px]" />
          ))
        )}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-200">Recent investigations</h2>
        <Button asChild variant="outline" size="sm">
          <Link href="/investigations">
            <FolderSearch className="size-4" />
            View all
          </Link>
        </Button>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {hydrated
          ? recent.map((inv) => (
              <InvestigationCard key={inv.id} investigation={inv} />
            ))
          : Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[150px]" />
            ))}
      </div>
    </div>
  );
}
