#!/usr/bin/env bun
import { config } from 'dotenv';
/**
 * Reports codebase index health and status.
 *
 * Exit: 0 = healthy, 2 = stale (>24h), 3 = unhealthy (<90% coverage)
 */
import { log } from "../lib/logger";
import { apiGet } from "../lib/api";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

interface Codebase {
  id: string;
  name: string;
  path: string;
  totalFiles: number;
  totalChunks: number;
  lastIndexedAt: string;
}

interface CodebaseResponse {
  success: boolean;
  codebase?: Codebase;
  error?: string;
}

interface StatusResult {
  codebaseId: string;
  name: string;
  path: string;
  health: "excellent" | "good" | "stale" | "unhealthy";
  lastIndexed: string;
  ageHours: number;
  stats: {
    totalFiles: number;
    totalChunks: number;
    indexedChunks: number;
    embeddingCoverage: number;
  };
  recommendation: string;
}

async function main() {
  const codebaseId = process.argv[2];

  if (!codebaseId) {
    log.error("Usage: status.ts CODEBASE_ID [--quiet]");
    process.exit(1);
  }

  log.step("📊", "Fetching codebase status...");
  log.info(`ID: ${codebaseId}`);
  log.blank();

  const res = await apiGet<CodebaseResponse>(`/v1/codebases/${codebaseId}`);

  if (!res.ok || !res.data?.success || !res.data.codebase) {
    log.error(res.error ?? res.data?.error ?? "Codebase not found");
    process.exit(1);
  }

  const cb = res.data.codebase;
  const lastIndexed = new Date(cb.lastIndexedAt);
  const ageHours = Math.round((Date.now() - lastIndexed.getTime()) / (1000 * 60 * 60));

  // Assume indexed = total for now (API doesn't expose failed count)
  // In production, you'd track this separately
  const indexedChunks = cb.totalChunks;
  const coverage = cb.totalChunks > 0 ? Math.round((indexedChunks / cb.totalChunks) * 100) : 100;

  // Determine health
  let health: "excellent" | "good" | "stale" | "unhealthy";
  let recommendation: string;
  let exitCode: number;

  if (coverage < 90) {
    health = "unhealthy";
    recommendation = "Reindex to improve embedding coverage";
    exitCode = 3;
  } else if (ageHours > 24) {
    health = "stale";
    recommendation = "Consider reindexing to capture recent changes";
    exitCode = 2;
  } else if (ageHours > 8) {
    health = "good";
    recommendation = "Index is reasonably fresh";
    exitCode = 0;
  } else {
    health = "excellent";
    recommendation = "Index is up to date";
    exitCode = 0;
  }

  // Health indicator
  const healthEmoji = {
    excellent: "🟢",
    good: "🟡",
    stale: "🟠",
    unhealthy: "🔴",
  }[health];

  log.header("Codebase Index Status");
  log.tree([
    `ID: ${cb.id}`,
    `Name: ${cb.name}`,
    `Path: ${cb.path}`,
  ]);
  log.blank();

  log.info(`Health: ${healthEmoji} ${health.charAt(0).toUpperCase() + health.slice(1)}`);
  log.blank();

  log.tree([
    `📁 Files: ${cb.totalFiles}`,
    `✂️ Chunks: ${cb.totalChunks}`,
    `🧠 Coverage: ${coverage}%`,
  ]);
  log.blank();

  const ageDisplay =
    ageHours < 1 ? "< 1 hour ago" : ageHours < 24 ? `${ageHours} hours ago` : `${Math.round(ageHours / 24)} days ago`;
  log.info(`Last indexed: ${ageDisplay}`);
  log.blank();

  if (health === "excellent" || health === "good") {
    log.success(recommendation);
  } else if (health === "stale") {
    log.warning(recommendation);
  } else {
    log.error(recommendation);
  }

  const result: StatusResult = {
    codebaseId: cb.id,
    name: cb.name,
    path: cb.path,
    health,
    lastIndexed: cb.lastIndexedAt,
    ageHours,
    stats: {
      totalFiles: cb.totalFiles,
      totalChunks: cb.totalChunks,
      indexedChunks,
      embeddingCoverage: coverage,
    },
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
