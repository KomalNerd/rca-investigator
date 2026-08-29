# RCA Investigator

**AI-Powered Production Investigation & Root Cause Analysis platform.**

A production-grade, modular prototype that reduces engineering investigation MTTR
(from ~10–14 workdays down to ≤ 1 workday) by automating evidence collection,
log/telemetry correlation, root-cause analysis, and automated PR fix generation —
while keeping a human in the loop and a self-improving knowledge base.

```
Jira Intake → Evidence Anchor Discovery → Telemetry/VCS Correlation
→ RCA Hypotheses → Human Validation → Automated PR Fix & Knowledge Update
```

The prototype runs **fully offline on mock data** — no live accounts or API keys
required. Every integration is behind an adapter interface so switching to live
providers (GitHub REST, Jira Cloud, Dynatrace, …) is a configuration change.

---

## Tech stack

- **Next.js 16** (App Router) · **React 19** · **TypeScript 5**
- **Tailwind CSS v4** · **Radix UI** primitives (shadcn/ui patterns) · **lucide-react**
- **Zustand** (persisted client state) · **TanStack Query** (async data)
- Modular **AI Provider SDK** (Anthropic / OpenAI / AWS Bedrock / offline mock), BYOK

## Getting started

```bash
npm install
npm run dev       # http://localhost:3000
```

Other commands:

```bash
npm run build     # production build
npm run lint      # eslint
npx tsc --noEmit  # typecheck
```

## What to try

1. Open **Investigations** and pick a ticket (e.g. *Mobile users randomly logged out*).
2. Click **Run automated triage** — watch the agent activity timeline stream
   Anchor Discovery → Telemetry Correlation → Code Analysis → RCA.
3. Review the **Evidence Bundle** (logs, trace waterfall, metric charts, ranked commits).
4. On **RCA & Hypotheses**, accept or reject ranked hypotheses (with evidence links).
5. Generate a **Fix & PR**, edit the description, and create the (mock) PR.
6. **Save to Knowledge Base** to close the loop, then browse the **Knowledge Hub**.
7. In **Settings**, configure the AI model (BYOK) and toggle connectors / run health checks.

## Architecture

```
src/
  app/                         # App Router routes (dashboard, investigations, knowledge, settings)
  components/
    ui/                        # Radix-based primitives (button, card, tabs, dialog, …)
    layout/                    # sidebar + mobile nav
    investigation/             # stepper, evidence explorer, RCA board, PR panel, timeline
  lib/
    types/                     # single source of truth for all domain types
    connectors/                # Connector & Adapter engine
      interfaces.ts            #   ITelemetryAdapter, ISourceControlAdapter, IIssueTrackerAdapter, …
      base.ts                  #   BaseAdapter
      manager.ts               #   ConnectorManager (registry + mock/live resolution)
      mock/                    #   mock implementations for every category
    ai/                        # Modular AI provider SDK (createAIProvider)
    agents/                    # Specialized agent skills framework
      skills/                  #   anchorDiscovery, telemetryCorrelator, codeAnalyzer, rcaEngine, prDrafter
      prompts.ts               #   prompt templates per skill
      pipeline.ts              #   orchestration (runTriage, runPrDrafter, …)
    data/                      # mock incident scenarios + seed knowledge patterns
    store/                     # Zustand store (persisted) driving the UI
```

### Connector & Adapter engine

Each external category has a typed interface with a built-in mock provider:

| Category      | Interface               | Example methods                                  |
| ------------- | ----------------------- | ------------------------------------------------ |
| Telemetry     | `ITelemetryAdapter`     | `fetchLogs`, `getTraces`, `getMetricsSummary`    |
| Source control| `ISourceControlAdapter` | `getRecentDiffs`, `blameFile`, `createPullRequest` |
| Issue tracker | `IIssueTrackerAdapter`  | `getIssue`, `postInvestigationComment`, `updateStatus` |
| Collaboration | `ICollaborationAdapter` | `postMessage`                                    |
| Knowledge base| `IKnowledgeBaseAdapter` | `searchSimilarIncidents`, `storeValidatedRCA`    |

### Specialized agent skills

Pluggable skills executed by the pipeline (`src/lib/agents`):

1. **Anchor Discovery** — parses freeform tickets into a structured anchor.
2. **Telemetry Correlator** — synthesizes logs/traces/metrics, filters noise.
3. **Code & Commit Analyzer** — ranks suspect commits in the blast radius.
4. **Hypothesis & RCA Engine** — ranks hypotheses using evidence + historical patterns.
5. **PR Drafter** — synthesizes a fix diff and drafts a pull request.

### Self-improving knowledge store

Schemas for **fingerprint patterns**, **safe query templates** (to prevent runaway
log scans), **anti-patterns** (debunked hypotheses to skip), and **runbooks**.
Validated RCAs are written back as reusable patterns.

## Going from mock → live

1. **AI:** open **Settings → AI Model & Key**, choose a provider and paste your key
   (stored in the browser only). Without a key, the offline mock analyst is used.
2. **Connectors:** toggle a connector off *Mock data* in Settings, then register a
   live adapter that implements the category interface:

   ```ts
   connectorManager.registerLive("sourceControl", "github", (config) => new GitHubAdapter(config));
   ```

   Live adapters extend `BaseAdapter` and implement the same interface as the mocks,
   so no call sites change.

> Prototype note: BYOK keys and connector settings are persisted to `localStorage`
> for convenience. In production, proxy provider calls through a server route and
> keep secrets server-side.
