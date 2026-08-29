<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# RCA Investigator — project notes

AI-powered production investigation & RCA platform (prototype). Next.js 16 App
Router, React 19, TypeScript, Tailwind v4, Zustand, TanStack Query, Radix UI.

## Verification commands
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`
- Build: `npm run build`
- Dev: `npm run dev` (http://localhost:3000)

Always run typecheck + lint + build before considering a change complete.

## Architecture map (`src/lib`)
- `types/` — all shared domain types (single source of truth).
- `connectors/` — `BaseAdapter`, `ConnectorManager`, adapter interfaces, and
  `mock/*` implementations. Register live adapters via `ConnectorManager.registerLive`.
- `ai/` — provider SDK (`createAIProvider`) for Anthropic/OpenAI/Bedrock/mock (BYOK).
- `agents/` — pluggable `skills/*`, `prompts.ts`, and `pipeline.ts` orchestration.
- `data/` — mock incident scenarios + seed knowledge patterns.
- `store/` — Zustand store (persisted to localStorage) driving the whole UI.

UI lives in `src/app` (routes) and `src/components` (ui primitives + investigation
widgets). All data pages are client components gated by `useHydrated()`.

## Switching mock → live
Everything is mock by default. In Settings, toggle a connector off "Mock data"
and register a live adapter factory in `ConnectorManager`. Provide AI keys via the
Settings BYOK form; with no key the offline mock analyst is used.
