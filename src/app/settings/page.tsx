"use client";

import { useState } from "react";
import {
  Boxes,
  Cpu,
  KeyRound,
  Loader2,
  Plug,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { ConnectorManager } from "@/lib/connectors";
import { AI_MODELS, modelsForProvider } from "@/lib/ai";
import { useAppStore } from "@/lib/store/useAppStore";
import { useHydrated } from "@/lib/store/useHydrated";
import type { AIProviderId, ConnectorCategory } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CONNECTION_META } from "@/lib/display";

const PROVIDERS: { id: AIProviderId; label: string }[] = [
  { id: "mock", label: "Built-in Mock (offline)" },
  { id: "anthropic", label: "Anthropic (Claude)" },
  { id: "openai", label: "OpenAI" },
  { id: "bedrock", label: "AWS Bedrock" },
];

export default function SettingsPage() {
  const hydrated = useHydrated();
  const aiConfig = useAppStore((s) => s.aiConfig);
  const connectors = useAppStore((s) => s.connectors);
  const setAiConfig = useAppStore((s) => s.setAiConfig);
  const updateConnector = useAppStore((s) => s.updateConnector);
  const resetAll = useAppStore((s) => s.resetAll);

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  const providerModels = modelsForProvider(aiConfig.provider);
  const needsKey = aiConfig.provider === "anthropic" || aiConfig.provider === "openai";
  const needsProxy = aiConfig.provider === "bedrock";

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Settings & Integrations</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Configure the AI model (BYOK) and external connectors. Everything runs on
            mock data until you connect live providers.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={resetAll}>
          <RotateCcw className="size-4" /> Reset demo
        </Button>
      </div>

      {/* AI model configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="size-4 text-indigo-400" /> AI Model & Key (BYOK)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Provider</Label>
            <Select
              value={aiConfig.provider}
              onValueChange={(v) => {
                const provider = v as AIProviderId;
                const firstModel = AI_MODELS.find((m) => m.provider === provider);
                setAiConfig({ provider, model: firstModel?.id ?? aiConfig.model });
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROVIDERS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Model</Label>
            <Select
              value={aiConfig.model}
              onValueChange={(v) => setAiConfig({ model: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {providerModels.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {needsKey && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="flex items-center gap-1.5">
                <KeyRound className="size-3.5" /> API key
              </Label>
              <Input
                type="password"
                placeholder={
                  aiConfig.provider === "anthropic" ? "sk-ant-…" : "sk-…"
                }
                value={aiConfig.apiKey ?? ""}
                onChange={(e) => setAiConfig({ apiKey: e.target.value })}
              />
              <p className="text-[11px] text-zinc-500">
                Stored locally in your browser only. Without a key, the offline mock
                analyst is used automatically.
              </p>
            </div>
          )}

          {needsProxy && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Bedrock signing proxy URL</Label>
              <Input
                placeholder="https://your-sigv4-proxy.internal/invoke"
                value={aiConfig.baseUrl ?? ""}
                onChange={(e) => setAiConfig({ baseUrl: e.target.value })}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Temperature ({aiConfig.temperature})</Label>
            <Input
              type="number"
              min={0}
              max={1}
              step={0.1}
              value={aiConfig.temperature}
              onChange={(e) =>
                setAiConfig({ temperature: Number(e.target.value) })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max tokens</Label>
            <Input
              type="number"
              min={256}
              max={8192}
              step={128}
              value={aiConfig.maxTokens}
              onChange={(e) => setAiConfig({ maxTokens: Number(e.target.value) })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Connectors */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Boxes className="size-4 text-indigo-400" /> Connectors
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {connectors.map((c) => (
            <ConnectorRow
              key={c.id}
              category={c.category}
              provider={c.provider}
              label={c.label}
              useMock={c.useMock}
              status={c.status}
              statusMessage={c.statusMessage}
              connectors={connectors}
              onToggleMock={(useMock) => updateConnector(c.id, { useMock })}
              onUpdate={(patch) => updateConnector(c.id, patch)}
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ConnectorRow({
  category,
  provider,
  label,
  useMock,
  status,
  statusMessage,
  connectors,
  onToggleMock,
  onUpdate,
}: {
  category: ConnectorCategory;
  provider: string;
  label: string;
  useMock: boolean;
  status: keyof typeof CONNECTION_META;
  statusMessage?: string;
  connectors: import("@/lib/types").ConnectorConfig[];
  onToggleMock: (useMock: boolean) => void;
  onUpdate: (patch: Partial<import("@/lib/types").ConnectorConfig>) => void;
}) {
  const [testing, setTesting] = useState(false);
  const meta = CONNECTION_META[status];

  async function test() {
    setTesting(true);
    onUpdate({ status: "connecting" });
    try {
      const mgr = new ConnectorManager(connectors);
      const adapter = pickAdapter(mgr, category);
      const res = await adapter.healthCheck();
      onUpdate({
        status: res.status,
        statusMessage: res.message,
        lastCheckedAt: res.checkedAt,
      });
    } catch (err) {
      onUpdate({
        status: "error",
        statusMessage: err instanceof Error ? err.message : "Health check failed",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-zinc-800 text-zinc-300">
          <Plug className="size-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-zinc-100">{label}</span>
            <Badge variant={meta.variant}>{meta.label}</Badge>
          </div>
          <div className="text-[11px] text-zinc-500">
            {category} · {provider}
            {statusMessage ? ` · ${statusMessage}` : ""}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-xs text-zinc-400">
          Mock data
          <Switch checked={useMock} onCheckedChange={onToggleMock} />
        </label>
        <Button variant="outline" size="sm" onClick={test} disabled={testing}>
          {testing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw className="size-3.5" />
          )}
          Test
        </Button>
      </div>
    </div>
  );
}

function pickAdapter(mgr: ConnectorManager, category: ConnectorCategory) {
  switch (category) {
    case "telemetry":
      return mgr.telemetry();
    case "sourceControl":
      return mgr.sourceControl();
    case "issueTracker":
      return mgr.issueTracker();
    case "collaboration":
      return mgr.collaboration();
    case "knowledgeBase":
      return mgr.knowledgeBase();
  }
}
