"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookMarked,
  LayoutDashboard,
  Radar,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/investigations", label: "Investigations", icon: Radar },
  { href: "/knowledge", label: "Knowledge Hub", icon: BookMarked },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-zinc-800 bg-[var(--color-panel)] md:flex">
      <div className="flex h-14 items-center gap-2 border-b border-zinc-800 px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Activity className="size-4" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-zinc-100">RCA Investigator</div>
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">
            Production RCA Platform
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-indigo-600/15 text-indigo-300"
                  : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200",
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-zinc-800 p-3">
        <div className="rounded-lg bg-zinc-900/60 p-3 text-[11px] leading-relaxed text-zinc-500">
          MTTR target
          <div className="mt-0.5 text-sm font-semibold text-emerald-400">
            10–14 days → ≤ 1 day
          </div>
        </div>
      </div>
    </aside>
  );
}
