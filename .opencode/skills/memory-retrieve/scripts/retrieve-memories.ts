#!/usr/bin/env bun
/**
 * Main orchestrator for memory retrieval.
 * Classifies query, executes appropriate search, handles fallback.
 *
 * Exit: 0 = success, 1 = error
 */
import { log } from "../../lib/logger";
import { apiGet, estimateTokens } from "../../lib/api";
import { $ } from "bun";

interface Memory {
  id: string;
  content: string;
  type: string;
  authorType: string;
  createdAt: string;
  similarity?: number;
}

interface Summary {
  id: string;
  summaryType: string;
  content: string;
  createdAt: string;
}

interface MemoriesResponse {
  success: boolean;
  memories?: Memory[];
  searchMethod?: string;
  error?: string;
}

interface SummariesResponse {
  success: boolean;
  summaries?: Summary[];
  error?: string;
}

interface Classification {
  type: "none" | "recent" | "keyword" | "semantic";
  confidence: string;
  extractedLimit: number | null;
}

const SCRIPT_DIR = import.meta.dir;

async function runScript(name: string, args: string[]): Promise<string> {
  const result = await $`bun ${SCRIPT_DIR}/${name} ${args} --quiet`.text();
  return result;
}

function extractJson(output: string): unknown {
  // Find the first { and last } to extract JSON
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  return JSON.parse(output.slice(start, end + 1));
}

async function main() {
  const projectId = process.argv[2];
  const query = process.argv[3];
  const limitArg = process.argv.indexOf("--limit");
  const limit = limitArg !== -1 ? parseInt(process.argv[limitArg + 1], 10) : 20;
  const includeSummaries = process.argv.includes("--include-summaries");
  const formatArg = process.argv.indexOf("--format");
  const format = formatArg !== -1 ? process.argv[formatArg + 1] : "text";

  if (!projectId) {
    log.error("Usage: retrieve-memories.ts PROJECT_ID [QUERY] [OPTIONS]");
    log.error("Options: --limit N, --include-summaries, --format json|text, --quiet");
    process.exit(1);
  }

  log.header("Memory Retrieval");
  log.info(`Project: ${projectId}`);
  log.info(`Query: "${query || "(none)"}"`);
  log.info(`Limit: ${limit}`);
  log.info(`Include summaries: ${includeSummaries}`);
  log.divider();
  log.blank();

  let memories: Memory[] = [];
  let searchMethod = "recent";

  if (!query) {
    // No query - get recent
    log.step("📋", "No query - fetching recent memories...");
    const res = await apiGet<MemoriesResponse>(
      `/v1/projects/${projectId}/memories?limit=${limit}`
    );
    if (res.ok && res.data?.success) {
      memories = res.data.memories ?? [];
      searchMethod = "recent";
    }
  } else {
    // Classify query
    log.step("🔍", "Classifying query...");
    const classifyOutput = await runScript("classify-query.ts", [query]);
    const classification = extractJson(classifyOutput) as Classification;
    
    log.info(`Type: ${classification.type} (${classification.confidence})`);
    log.blank();

    if (classification.type === "recent") {
      const n = classification.extractedLimit ?? limit;
      log.step("📋", `Recent query - fetching last ${n}...`);
      const res = await apiGet<MemoriesResponse>(
        `/v1/projects/${projectId}/memories?limit=${n}`
      );
      if (res.ok && res.data?.success) {
        memories = res.data.memories ?? [];
        searchMethod = "recent";
      }
    } else if (classification.type === "keyword") {
      log.step("🔤", "Keyword search...");
      const keywordOutput = await runScript("search-keyword.ts", [projectId, query, "--limit", String(limit)]);
      const keywordResult = extractJson(keywordOutput) as { memories: Memory[] };
      memories = keywordResult?.memories ?? [];
      searchMethod = "keyword";
    } else {
      // Semantic search with fallback
      log.step("🧠", "Semantic search...");
      const res = await apiGet<MemoriesResponse>(
        `/v1/projects/${projectId}/memories?query=${encodeURIComponent(query)}&limit=${limit}`
      );
      
      if (res.ok && res.data?.success && (res.data.memories?.length ?? 0) > 0) {
        memories = res.data.memories ?? [];
        searchMethod = res.data.searchMethod ?? "vector";
      } else {
        // Fallback to keyword
        log.warning("No vector results - falling back to keyword...");
        const keywordOutput = await runScript("search-keyword.ts", [projectId, query, "--limit", String(limit)]);
        const keywordResult = extractJson(keywordOutput) as { memories: Memory[] };
        memories = keywordResult?.memories ?? [];
        searchMethod = "keyword_fallback";
      }
    }
  }

  // Fetch summaries if requested
  let summaries: Summary[] = [];
  if (includeSummaries) {
    log.step("📚", "Fetching summaries...");
    const res = await apiGet<SummariesResponse>(
      `/v1/projects/${projectId}/summaries?limit=5`
    );
    if (res.ok && res.data?.success) {
      summaries = (res.data.summaries ?? []).map((s: any) => ({
        id: s.id,
        summaryType: s.summaryType,
        content: s.content,
        createdAt: s.createdAt,
      }));
    }
  }

  // Calculate stats
  const totalTokens =
    memories.reduce((sum, m) => sum + estimateTokens(m.content), 0) +
    summaries.reduce((sum, s) => sum + estimateTokens(s.content), 0);

  log.blank();
  log.divider();
  log.step("📊", "Results");
  log.tree([
    `Memories: ${memories.length}`,
    `Summaries: ${summaries.length}`,
    `Search method: ${searchMethod}`,
    `Total tokens: ${totalTokens.toLocaleString()}`,
  ]);
  log.blank();

  if (memories.length > 0) {
    log.info("Top results:");
    const preview = memories.slice(0, 5).map((m) => {
      const sim = m.similarity ? `[${m.similarity.toFixed(2)}] ` : "";
      const snippet = m.content.length > 40 ? m.content.slice(0, 37) + "..." : m.content;
      return `${sim}"${snippet}"`;
    });
    log.tree(preview);
    if (memories.length > 5) log.info(`... and ${memories.length - 5} more`);
  }

  log.blank();
  log.success(`Retrieved ${memories.length} memories`);
  log.divider();
  log.blank();

  // Output
  if (format === "json") {
    log.json({
      success: true,
      memories,
      summaries,
      searchMethod,
      totalTokens,
      count: memories.length,
    });
  } else {
    // Text format
    if (summaries.length > 0) {
      console.log("\n## Summaries\n");
      for (const s of summaries) {
        console.log(`### ${s.summaryType} (${new Date(s.createdAt).toLocaleDateString()})`);
        console.log(s.content.slice(0, 500) + (s.content.length > 500 ? "..." : ""));
        console.log();
      }
    }
    if (memories.length > 0) {
      console.log("\n## Memories\n");
      for (const m of memories.slice(0, 20)) {
        const sim = m.similarity ? ` [${m.similarity.toFixed(2)}]` : "";
        console.log(`- **${m.type}**${sim}: ${m.content}`);
      }
    }
  }
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
