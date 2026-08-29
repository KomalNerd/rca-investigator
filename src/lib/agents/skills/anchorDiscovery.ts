import type { Environment, EvidenceAnchor, IssueTicket } from "@/lib/types";
import { clamp } from "@/lib/utils";
import { getScenarioByTicketId } from "@/lib/data/incidents";
import { anchorDiscoveryPrompt } from "../prompts";
import type { AgentSkill, SkillContext } from "../types";

const CUSTOMER_RE = /\bcust_\d+\b/gi;
const TRACE_RE = /\btrace-[a-z0-9-]+\b/gi;
const ERROR_CODE_RE = /\b(?:AUTH_\d+|[45]\d{2}|[A-Z][a-zA-Z]+Error|ETIMEDOUT)\b/g;
const ENV_RE = /\b(production|prod|staging|stage|development|dev)\b/i;

function normalizeEnv(raw?: string): Environment {
  if (!raw) return "unknown";
  const v = raw.toLowerCase();
  if (v.startsWith("prod")) return "production";
  if (v.startsWith("stag")) return "staging";
  if (v.startsWith("dev")) return "development";
  return "unknown";
}

function uniq(values: string[]): string[] {
  return Array.from(new Set(values));
}

/**
 * Anchor Discovery Skill — parses a freeform ticket into a structured anchor:
 * customer ids, correlation ids, error signatures, environment, platforms, and a
 * bounded time window. Real regex extraction is merged with scenario ground
 * truth for fields that are hard to parse from prose (exact time window).
 */
export const anchorDiscoverySkill: AgentSkill<EvidenceAnchor> = {
  id: "anchor-discovery",
  name: "Anchor Discovery",
  description:
    "Parses the ticket to extract customer ids, time window, environment, and error signatures.",
  stage: "intake",

  async run(ctx: SkillContext): Promise<EvidenceAnchor> {
    const ticket = ctx.investigation.ticket;
    const text = `${ticket.title}\n${ticket.description}`;

    ctx.emit("Reading ticket title & description");
    const customerIds = uniq((text.match(CUSTOMER_RE) ?? []).map((s) => s.toLowerCase()));
    const correlationIds = uniq(text.match(TRACE_RE) ?? []);
    const errorSignatures = uniq(text.match(ERROR_CODE_RE) ?? []);
    const environment = normalizeEnv(text.match(ENV_RE)?.[0] ?? ticket.environment);

    ctx.emit(
      `Extracted ${customerIds.length} customer id(s), ${correlationIds.length} correlation id(s), ${errorSignatures.length} error signature(s)`,
    );

    // Scenario ground-truth fills the time window & platforms that prose parsing
    // cannot reliably infer. A live skill would derive these from ticket fields.
    const scenario = getScenarioByTicketId(ticket.id);
    const expected = scenario?.expectedAnchor;

    const platforms = uniq([
      ...(/\bios\b/i.test(text) ? ["ios"] : []),
      ...(/\bandroid\b/i.test(text) ? ["android"] : []),
      ...(/\bbackend\b/i.test(text) ? ["backend"] : []),
      ...(expected?.affectedPlatforms ?? []),
    ]);

    const keywords = uniq([
      ...(expected?.keywords ?? []),
      ...errorSignatures.map((s) => s.toLowerCase()),
    ]);

    const anchor: EvidenceAnchor = {
      customerIds: customerIds.length ? customerIds : expected?.customerIds ?? [],
      correlationIds: correlationIds.length
        ? correlationIds
        : expected?.correlationIds ?? [],
      service: ticket.service ?? expected?.service,
      environment,
      timeWindow: expected?.timeWindow ?? {
        from: new Date(new Date(ticket.createdAt).getTime() - 30 * 60_000).toISOString(),
        to: ticket.updatedAt,
      },
      errorSignatures: errorSignatures.length
        ? errorSignatures
        : expected?.errorSignatures ?? [],
      affectedEndpoints: expected?.affectedEndpoints ?? [],
      affectedPlatforms: platforms,
      keywords,
      confidence: clamp(
        0.55 +
          (customerIds.length ? 0.1 : 0) +
          (correlationIds.length ? 0.1 : 0) +
          (errorSignatures.length ? 0.15 : 0),
        0,
        0.95,
      ),
    };

    ctx.emit(
      `Anchored to service "${anchor.service}" in ${anchor.environment} between the reported window`,
    );

    const draft = buildAnchorNarrative(ticket, anchor);
    const { system, prompt } = anchorDiscoveryPrompt(ticket, draft);
    const ai = await ctx.ai.complete({ system, prompt });
    anchor.notes = ai.text;

    return anchor;
  },
};

function buildAnchorNarrative(ticket: IssueTicket, anchor: EvidenceAnchor): string {
  return [
    `Anchored investigation for ${ticket.key} (${ticket.severity.toUpperCase()}).`,
    `Service: ${anchor.service ?? "unknown"} · Environment: ${anchor.environment}.`,
    anchor.customerIds.length
      ? `Impacted customers: ${anchor.customerIds.join(", ")}.`
      : "No specific customer ids referenced.",
    anchor.correlationIds.length
      ? `Correlation ids: ${anchor.correlationIds.join(", ")}.`
      : "No correlation ids referenced.",
    `Error signatures: ${anchor.errorSignatures.join(", ") || "n/a"}.`,
    anchor.affectedPlatforms.length
      ? `Affected platforms: ${anchor.affectedPlatforms.join(", ")}.`
      : "",
    `Time window: ${anchor.timeWindow.from} → ${anchor.timeWindow.to}.`,
  ]
    .filter(Boolean)
    .join(" ");
}
