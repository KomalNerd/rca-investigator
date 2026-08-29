import type { KnowledgePattern, KnowledgeSearchResult } from "@/lib/types";
import { clamp, sleep } from "@/lib/utils";
import { SEED_KNOWLEDGE_PATTERNS } from "@/lib/data/knowledge";
import { BaseAdapter } from "../base";
import type { IKnowledgeBaseAdapter } from "../interfaces";

/**
 * Mock knowledge-base adapter — an in-memory vector-store stand-in.
 *
 * Similarity is computed with a lightweight lexical + tag overlap score so the
 * prototype works without an embedding model. A live adapter would swap this for
 * cosine similarity over real embeddings against a vector DB (pgvector, Pinecone).
 */
const store: KnowledgePattern[] = SEED_KNOWLEDGE_PATTERNS.map((p) => ({ ...p }));

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
}

function scorePattern(
  pattern: KnowledgePattern,
  queryTokens: string[],
  tags: string[],
): number {
  const haystack = tokenize(
    [
      pattern.title,
      pattern.description,
      pattern.rootCause ?? "",
      pattern.recommendedFix ?? "",
      pattern.rejectionReason ?? "",
      ...pattern.signatures,
      ...pattern.tags,
    ].join(" "),
  );
  const haySet = new Set(haystack);
  const hits = queryTokens.filter((t) => haySet.has(t)).length;
  const lexical = queryTokens.length ? hits / queryTokens.length : 0;

  const tagSet = new Set(pattern.tags.map((t) => t.toLowerCase()));
  const tagHits = tags.filter((t) => tagSet.has(t.toLowerCase())).length;
  const tagScore = tags.length ? tagHits / tags.length : 0;

  return clamp(lexical * 0.7 + tagScore * 0.3, 0, 1);
}

export class MockKnowledgeBaseAdapter
  extends BaseAdapter
  implements IKnowledgeBaseAdapter
{
  readonly category = "knowledgeBase" as const;

  async searchSimilarIncidents(
    query: string,
    tags: string[] = [],
  ): Promise<KnowledgeSearchResult[]> {
    await sleep(200);
    const queryTokens = tokenize(query);
    return store
      .map((pattern) => ({ pattern, score: scorePattern(pattern, queryTokens, tags) }))
      .filter((r) => r.score > 0.05)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }

  async listPatterns(): Promise<KnowledgePattern[]> {
    await sleep(120);
    return store.map((p) => ({ ...p }));
  }

  async storeValidatedRCA(pattern: KnowledgePattern): Promise<KnowledgePattern> {
    await sleep(200);
    const existing = store.findIndex((p) => p.id === pattern.id);
    const stamped: KnowledgePattern = {
      ...pattern,
      updatedAt: new Date().toISOString(),
    };
    if (existing >= 0) {
      stamped.timesMatched = store[existing].timesMatched + 1;
      store[existing] = stamped;
    } else {
      store.unshift(stamped);
    }
    return { ...stamped };
  }
}
