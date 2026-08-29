"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useAppStore } from "@/lib/store/useAppStore";
import { useHydrated } from "@/lib/store/useHydrated";
import { InvestigationCard } from "@/components/investigation/investigation-card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { InvestigationStatus } from "@/lib/types";

const FILTERS: { id: "all" | InvestigationStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "intake", label: "Intake" },
  { id: "validation", label: "Awaiting validation" },
  { id: "resolution", label: "Resolution" },
  { id: "closed", label: "Closed" },
];

export default function InvestigationsPage() {
  const hydrated = useHydrated();
  const order = useAppStore((s) => s.order);
  const byId = useAppStore((s) => s.investigations);
  const investigations = useMemo(
    () => order.map((id) => byId[id]).filter(Boolean),
    [order, byId],
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");

  const filtered = useMemo(() => {
    return investigations
      .filter(Boolean)
      .filter((i) => (filter === "all" ? true : i.status === filter))
      .filter((i) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          i.ticket.title.toLowerCase().includes(q) ||
          i.ticket.key.toLowerCase().includes(q) ||
          (i.ticket.service ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  }, [investigations, filter, query]);

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <h1 className="text-xl font-semibold text-zinc-100">Investigations</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Pick a ticket to open the Investigation Studio and run automated triage.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, key, or service"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={filter === f.id ? "default" : "outline"}
              className={cn(filter !== f.id && "text-zinc-400")}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {!hydrated ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[150px]" />
          ))
        ) : filtered.length ? (
          filtered.map((inv) => (
            <InvestigationCard key={inv.id} investigation={inv} />
          ))
        ) : (
          <div className="col-span-full rounded-xl border border-dashed border-zinc-800 p-10 text-center text-sm text-zinc-500">
            No investigations match your filters.
          </div>
        )}
      </div>
    </div>
  );
}
