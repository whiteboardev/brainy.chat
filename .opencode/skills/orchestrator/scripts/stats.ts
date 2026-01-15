#!/usr/bin/env bun
/**
 * Statistics CLI for the orchestrator.
 * Retrieves project-level statistics and metrics.
 */

import { apiGet, PROJECT_ID } from "../../lib/api";
import { log } from "../../lib/logger";

// ============ Types ============

interface ProjectStats {
  totalStories: number;
  storiesByStatus: Record<string, number>;
  storiesByComplexity: Record<string, number>;
  totalPlans: number;
  plansByStatus: Record<string, number>;
  totalTasks: number;
  tasksByStatus: Record<string, number>;
  totalTokensUsed: number;
  averageAccuracyScore: number | null;
}

interface StatsResponse {
  success: boolean;
  stats?: ProjectStats;
  error?: string;
}

// ============ API Functions ============

async function getStats(projectId: string): Promise<StatsResponse> {
  return apiGet<StatsResponse>(`/v1/projects/${projectId}/orchestrator/stats`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

// ============ CLI Handlers ============

async function handleStats(args: string[]): Promise<void> {
  const projectId = args[0] || PROJECT_ID;

  log.step("📊", `Fetching stats for project: ${projectId}`);
  const result = await getStats(projectId);

  if (result.success && result.stats) {
    const stats = result.stats;

    log.header("Overview");
    log.info(`Total Stories: ${stats.totalStories}`);
    log.info(`Total Plans: ${stats.totalPlans}`);
    log.info(`Total Tasks: ${stats.totalTasks}`);
    log.info(`Total Tokens Used: ${stats.totalTokensUsed.toLocaleString()}`);

    if (stats.averageAccuracyScore !== null) {
      log.info(`Average Accuracy: ${(stats.averageAccuracyScore * 100).toFixed(1)}%`);
    }

    if (Object.keys(stats.storiesByStatus).length > 0) {
      log.blank();
      log.header("Stories by Status");
      for (const [status, count] of Object.entries(stats.storiesByStatus)) {
        log.progress(status, count, stats.totalStories);
      }
    }

    if (Object.keys(stats.storiesByComplexity).length > 0) {
      log.blank();
      log.header("Stories by Complexity");
      for (const [complexity, count] of Object.entries(stats.storiesByComplexity)) {
        log.progress(complexity, count, stats.totalStories);
      }
    }

    if (Object.keys(stats.tasksByStatus).length > 0) {
      log.blank();
      log.header("Tasks by Status");
      for (const [status, count] of Object.entries(stats.tasksByStatus)) {
        log.progress(status, count, stats.totalTasks);
      }
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Failed to fetch stats");
    process.exit(1);
  }
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Orchestrator Statistics CLI

Usage:
  bun stats.ts [projectId]    Get project statistics

Environment:
  BRAINY_PROJECT_ID    Default project ID

Examples:
  bun stats.ts
  bun stats.ts abc123-def456
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleStats(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
