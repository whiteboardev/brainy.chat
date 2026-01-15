#!/usr/bin/env bun
/**
 * Performs keyword/fallback search on memories.
 * Used when vector search returns no results.
 *
 * Exit: 0 = found results, 2 = no results
 */
import { log } from "../../lib/logger";
import { apiGet, estimateTokens } from "../../lib/api";

interface Memory {
  id: string;
  content: string;
  type: string;
  authorType: string;
  createdAt: string;
}

interface MemoriesResponse {
  success: boolean;
  memories?: Memory[];
  searchMethod?: string;
  error?: string;
}

async function main() {
  const projectId = process.argv[2];
  const query = process.argv[3];
  const limitArg = process.argv.indexOf("--limit");
  const limit = limitArg !== -1 ? parseInt(process.argv[limitArg + 1], 10) : 20;

  if (!projectId || !query) {
    log.error("Usage: search-keyword.ts PROJECT_ID QUERY [--limit N] [--quiet]");
    process.exit(1);
  }

  log.step("🔤", "Keyword search (fallback)...");
  log.info(`Query: "${query}"`);
  log.info(`Limit: ${limit}`);
  log.blank();

  // Fetch recent memories and filter client-side
  // API doesn't have dedicated keyword endpoint, so we search in content
  const res = await apiGet<MemoriesResponse>(
    `/v1/projects/${projectId}/memories?limit=${Math.min(limit * 5, 200)}`
  );

  if (!res.ok || !res.data?.success) {
    log.error(res.error ?? res.data?.error ?? "Search failed");
    process.exit(1);
  }

  const allMemories = res.data.memories ?? [];
  const queryLower = query.toLowerCase();
  const keywords = queryLower.split(/\s+/).filter((w) => w.length > 2);

  // Score by keyword matches
  const scored = allMemories
    .map((m) => {
      const contentLower = m.content.toLowerCase();
      const matches = keywords.filter((kw) => contentLower.includes(kw)).length;
      return { memory: m, score: matches };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const memories = scored.map((s) => s.memory);

  if (memories.length === 0) {
    log.warning("No keyword matches found");
    log.blank();
    log.json({ success: true, count: 0, searchMethod: "keyword", memories: [] });
    process.exit(2);
  }

  const totalTokens = memories.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  log.success(`Found ${memories.length} keyword matches`);
  log.info(`Estimated tokens: ${totalTokens.toLocaleString()}`);
  log.blank();

  log.info("Matches:");
  const preview = memories.slice(0, 5).map((m) => {
    const snippet = m.content.length > 45 ? m.content.slice(0, 42) + "..." : m.content;
    return `"${snippet}"`;
  });
  log.tree(preview);

  log.blank();
  log.json({
    success: true,
    count: memories.length,
    totalTokens,
    searchMethod: "keyword",
    memories,
  });
}

main();
