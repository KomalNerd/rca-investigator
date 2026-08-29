"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home", exact: true },
  { href: "/investigations", label: "Investigations" },
  { href: "/knowledge", label: "Knowledge" },
  { href: "/settings", label: "Settings" },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <header className="flex items-center gap-3 border-b border-zinc-800 bg-[var(--color-panel)] px-4 py-2 md:hidden">
      <div className="flex size-7 items-center justify-center rounded-md bg-indigo-600 text-white">
        <Activity className="size-4" />
      </div>
      <span className="text-sm font-semibold text-zinc-100">RCA Investigator</span>
      <nav className="ml-auto flex items-center gap-1 overflow-x-auto">
        {NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium",
                active
                  ? "bg-indigo-600/15 text-indigo-300"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
