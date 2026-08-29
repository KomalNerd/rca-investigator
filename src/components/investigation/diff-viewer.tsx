import { cn } from "@/lib/utils";

/** Renders a unified diff with add/remove/hunk syntax highlighting. */
export function DiffViewer({ diff, className }: { diff: string; className?: string }) {
  const lines = diff.split("\n");
  return (
    <pre
      className={cn(
        "overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed",
        className,
      )}
    >
      {lines.map((line, i) => {
        const isMeta =
          line.startsWith("diff ") ||
          line.startsWith("index ") ||
          line.startsWith("--- ") ||
          line.startsWith("+++ ");
        const isHunk = line.startsWith("@@");
        const isAdd = line.startsWith("+") && !line.startsWith("+++");
        const isDel = line.startsWith("-") && !line.startsWith("---");
        return (
          <div
            key={i}
            className={cn(
              "whitespace-pre px-2",
              isMeta && "text-zinc-500",
              isHunk && "bg-sky-500/10 text-sky-300",
              isAdd && "bg-emerald-500/10 text-emerald-300",
              isDel && "bg-rose-500/10 text-rose-300",
              !isMeta && !isHunk && !isAdd && !isDel && "text-zinc-300",
            )}
          >
            {line || " "}
          </div>
        );
      })}
    </pre>
  );
}
