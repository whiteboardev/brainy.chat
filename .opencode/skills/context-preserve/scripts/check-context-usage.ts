#!/usr/bin/env bun
/**
 * Checks context window usage and recommends preservation level.
 *
 * Exit: 2 = skip, 3 = quick, 4 = full
 */
import { log } from "../../lib/logger";
import { apiGet, estimateTokens } from "../../lib/api";

interface Memory {
  id: string;
  content: string;
}

interface Summary {
  id: string;
  content: string;
}

interface MemoriesResponse {
  success: boolean;
  memories?: Memory[];
}

interface SummariesResponse {
  success: boolean;
  summaries?: Summary[];
}

// Thresholds (can be overridden via env)
const SKIP_THRESHOLD = parseInt(process.env.CTX_SKIP_THRESHOLD ?? "50", 10);
const QUICK_THRESHOLD = parseInt(process.env.CTX_QUICK_THRESHOLD ?? "75", 10);
const CONTEXT_WINDOW = parseInt(process.env.CTX_WINDOW_SIZE ?? "128000", 10);

interface UsageResult {
  memoryCount: number;
  memoryTokens: number;
  summaryCount: number;
  summaryTokens: number;
  totalTokens: number;
  percentUsed: number;
  level: "skip" | "quick" | "full";
  recommendation: string;
}

async function main() {
  const projectId = process.argv[2];
  const tokensArg = process.argv.indexOf("--tokens");
  const providedTokens = tokensArg !== -1 ? parseInt(process.argv[tokensArg + 1], 10) : null;

  if (!projectId) {
    log.error("Usage: check-context-usage.ts PROJECT_ID [--tokens N] [--quiet]");
    process.exit(1);
  }

  log.step("🔍", "Scanning context window...");
  log.info(`Project: ${projectId}`);
  log.info(`Window size: ${CONTEXT_WINDOW.toLocaleString()} tokens`);
  log.blank();

  // Fetch memories
  const memRes = await apiGet<MemoriesResponse>(
    `/v1/projects/${projectId}/memories?limit=500`
  );
  const memories = memRes.ok ? memRes.data?.memories ?? [] : [];
  const memoryTokens = memories.reduce((sum, m) => sum + estimateTokens(m.content), 0);

  // Fetch summaries
  const sumRes = await apiGet<SummariesResponse>(
    `/v1/projects/${projectId}/summaries?limit=20`
  );
  const summaries = sumRes.ok ? sumRes.data?.summaries ?? [] : [];
  const summaryTokens = summaries.reduce((sum, s) => sum + estimateTokens(s.content ?? ""), 0);

  // Calculate total (use provided tokens if available, otherwise estimate)
  const estimatedTokens = memoryTokens + summaryTokens;
  const totalTokens = providedTokens ?? estimatedTokens;
  const percentUsed = Math.round((totalTokens / CONTEXT_WINDOW) * 100);

  // Determine level
  let level: "skip" | "quick" | "full";
  let recommendation: string;
  let exitCode: number;

  if (percentUsed < SKIP_THRESHOLD) {
    level = "skip";
    recommendation = "Context healthy - no preservation needed";
    exitCode = 2;
  } else if (percentUsed < QUICK_THRESHOLD) {
    level = "quick";
    recommendation = "Moderate usage - quick summary recommended";
    exitCode = 3;
  } else {
    level = "full";
    recommendation = "High usage - full preservation required";
    exitCode = 4;
  }

  // Output
  log.step("📊", `Current usage: ${totalTokens.toLocaleString()} tokens (${percentUsed}%)`);
  log.tree([
    `Memories: ${memoryTokens.toLocaleString()} tokens (${memories.length} items)`,
    `Summaries: ${summaryTokens.toLocaleString()} tokens (${summaries.length} items)`,
    providedTokens ? `Provided estimate: ${providedTokens.toLocaleString()} tokens` : `Estimated total: ${estimatedTokens.toLocaleString()} tokens`,
  ]);
  log.blank();

  // Visual indicator
  const barWidth = 30;
  const filled = Math.min(Math.round((percentUsed / 100) * barWidth), barWidth);
  const bar = "█".repeat(filled) + "░".repeat(barWidth - filled);
  const color = level === "skip" ? "✅" : level === "quick" ? "⚠️" : "🔴";
  log.info(`${color} [${bar}] ${percentUsed}%`);
  log.blank();

  if (level === "skip") {
    log.success(recommendation);
  } else if (level === "quick") {
    log.warning(recommendation);
  } else {
    log.error(recommendation);
  }

  const result: UsageResult = {
    memoryCount: memories.length,
    memoryTokens,
    summaryCount: summaries.length,
    summaryTokens,
    totalTokens,
    percentUsed,
    level,
    recommendation,
  };

  log.blank();
  log.json(result);
  process.exit(exitCode);
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
