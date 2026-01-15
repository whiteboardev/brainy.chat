#!/usr/bin/env bun
/**
 * Performs vector similarity search on memories.
 *
 * Exit: 0 = found results, 2 = no results (triggers fallback)
 */
import { log } from "../../lib/logger";
import { apiGet, estimateTokens } from "../../lib/api";

interface Memory {
  id: string;
  content: string;
  type: string;
  authorType: string;
  createdAt: string;
  similarity?: number;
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
    log.error("Usage: search-vector.ts PROJECT_ID QUERY [--limit N] [--quiet]");
    process.exit(1);
  }

  log.step("🧠", "Vector similarity search...");
  log.info(`Query: "${query}"`);
  log.info(`Limit: ${limit}`);
  log.blank();

  const encoded = encodeURIComponent(query);
  const res = await apiGet<MemoriesResponse>(
    `/v1/projects/${projectId}/memories?query=${encoded}&limit=${limit}`
  );

  if (!res.ok || !res.data?.success) {
    log.error(res.error ?? res.data?.error ?? "Search failed");
    process.exit(1);
  }

  const memories = res.data.memories ?? [];
  const method = res.data.searchMethod ?? "unknown";

  if (memories.length === 0) {
    log.warning("No results found");
    log.info("Exit code 2 signals fallback needed");
    log.blank();
    log.json({ success: true, count: 0, searchMethod: method, memories: [] });
    process.exit(2);
  }

  const totalTokens = memories.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  log.success(`Found ${memories.length} results (${method})`);
  log.info(`Estimated tokens: ${totalTokens.toLocaleString()}`);
  log.blank();

  log.info("Top matches:");
  const preview = memories.slice(0, 5).map((m) => {
    const sim = m.similarity ? `[${m.similarity.toFixed(2)}]` : "";
    const snippet = m.content.length > 40 ? m.content.slice(0, 37) + "..." : m.content;
    return `${sim} "${snippet}"`;
  });
  log.tree(preview);

  log.blank();
  log.json({
    success: true,
    count: memories.length,
    totalTokens,
    searchMethod: method,
    memories,
  });
}

main();
