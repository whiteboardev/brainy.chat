#!/usr/bin/env bun
/**
 * Fetches most recent memories without search.
 *
 * Exit: 0 = success, 1 = error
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
  error?: string;
}

async function main() {
  const projectId = process.argv[2];
  const limitArg = process.argv.indexOf("--limit");
  const limit = limitArg !== -1 ? parseInt(process.argv[limitArg + 1], 10) : 10;

  if (!projectId) {
    log.error("Usage: get-recent-memories.ts PROJECT_ID [--limit N] [--quiet]");
    process.exit(1);
  }

  log.step("📋", "Fetching recent memories...");
  log.info(`Project: ${projectId}`);
  log.info(`Limit: ${limit}`);
  log.blank();

  const res = await apiGet<MemoriesResponse>(`/v1/projects/${projectId}/memories?limit=${limit}`);

  if (!res.ok || !res.data?.success) {
    log.error(res.error ?? res.data?.error ?? "Failed to fetch memories");
    process.exit(1);
  }

  const memories = res.data.memories ?? [];
  const totalTokens = memories.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  log.success(`Found ${memories.length} memories`);
  log.info(`Estimated tokens: ${totalTokens.toLocaleString()}`);
  log.blank();

  if (memories.length > 0) {
    log.info("Recent:");
    const preview = memories.slice(0, 5).map((m) => {
      const snippet = m.content.length > 50 ? m.content.slice(0, 47) + "..." : m.content;
      return `[${m.type}] "${snippet}"`;
    });
    log.tree(preview);
    if (memories.length > 5) {
      log.info(`... and ${memories.length - 5} more`);
    }
  }

  log.blank();
  log.json({
    success: true,
    count: memories.length,
    totalTokens,
    memories,
  });
}

main();
