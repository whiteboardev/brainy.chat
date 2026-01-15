#!/usr/bin/env bun
/**
 * Main codebase indexing orchestrator.
 * Calls the API to perform indexing with progress output.
 *
 * Exit: 0 = success, 1 = error, 2 = partial failure
 */
import { log } from "./lib/logger";
import { apiPost, apiGet } from "./lib/api";
import { resolve } from "path";

interface IndexResponse {
  success: boolean;
  codebaseId?: string;
  stats?: {
    totalFiles: number;
    newFiles: number;
    modifiedFiles: number;
    deletedFiles: number;
    totalChunks: number;
    indexedChunks: number;
  };
  error?: string;
}

interface CodebaseResponse {
  success: boolean;
  codebase?: {
    id: string;
    path: string;
  };
}

interface IndexResult {
  success: boolean;
  codebaseId: string;
  mode: "new" | "incremental";
  stats: {
    totalFiles: number;
    newFiles: number;
    modifiedFiles: number;
    deletedFiles: number;
    totalChunks: number;
    indexedChunks: number;
    failedChunks: number;
  };
  timing: {
    totalMs: number;
  };
}

async function main() {
  const projectId = process.argv[2];
  const name = process.argv[3];
  const inputPath = process.argv[4];
  const dryRun = process.argv.includes("--dry-run");

  if (!projectId || !name || !inputPath) {
    log.error("Usage: index-codebase.ts PROJECT_ID NAME PATH [--dry-run] [--quiet]");
    process.exit(1);
  }

  const absolutePath = resolve(inputPath);
  const startTime = Date.now();

  log.header("Codebase Indexing");
  log.info(`Project: ${projectId}`);
  log.info(`Name: ${name}`);
  log.info(`Path: ${absolutePath}`);
  if (dryRun) log.info("Mode: DRY RUN (no changes)");
  log.divider();
  log.blank();

  // Check if codebase exists
  log.step("🔍", "Checking for existing codebase...");
  const checkRes = await apiGet<{ success: boolean; codebases?: Array<{ id: string; path: string }> }>(
    `/v1/projects/${projectId}/codebases`
  );

  const existing = checkRes.ok
    ? checkRes.data?.codebases?.find((c) => c.path === absolutePath)
    : null;

  const mode = existing ? "incremental" : "new";
  log.info(`Mode: ${mode === "new" ? "Full index (new codebase)" : "Incremental update"}`);
  log.blank();

  if (dryRun) {
    log.warning("DRY RUN - would index codebase");
    log.blank();
    log.json({
      success: true,
      dryRun: true,
      mode,
      codebaseId: existing?.id ?? null,
    });
    return;
  }

  // Perform indexing
  log.step("🚀", "Starting indexing...");
  log.divider();
  log.blank();

  let res: Awaited<ReturnType<typeof apiPost<IndexResponse>>>;

  if (existing) {
    // Reindex existing
    log.step("🔄", "Reindexing existing codebase...");
    res = await apiPost<IndexResponse>(`/v1/codebases/${existing.id}/reindex`, {});
  } else {
    // Create new
    log.step("📁", "Creating new codebase index...");
    res = await apiPost<IndexResponse>(`/v1/projects/${projectId}/codebases`, {
      name,
      path: absolutePath,
    });
  }

  if (!res.ok || !res.data?.success) {
    log.error(res.error ?? res.data?.error ?? "Indexing failed");
    process.exit(1);
  }

  const stats = res.data.stats!;
  const codebaseId = res.data.codebaseId!;
  const totalMs = Date.now() - startTime;

  // Results
  log.blank();
  log.divider();
  log.step("📊", "Results");
  log.divider();
  log.blank();

  if (mode === "new") {
    log.tree([
      `Files indexed: ${stats.totalFiles}`,
      `Chunks created: ${stats.totalChunks}`,
      `Embeddings: ${stats.indexedChunks}`,
    ]);
  } else {
    log.tree([
      `New files: ${stats.newFiles} 📝`,
      `Modified: ${stats.modifiedFiles} ✏️`,
      `Deleted: ${stats.deletedFiles} 🗑️`,
      `Total chunks: ${stats.totalChunks}`,
      `Indexed: ${stats.indexedChunks}`,
    ]);
  }

  const failedChunks = stats.totalChunks - stats.indexedChunks;
  const coverage = stats.totalChunks > 0
    ? Math.round((stats.indexedChunks / stats.totalChunks) * 100)
    : 100;

  log.blank();
  log.info(`Embedding coverage: ${coverage}%`);
  if (failedChunks > 0) {
    log.warning(`${failedChunks} chunks failed embedding (will retry on next index)`);
  }

  log.blank();
  log.info(`Duration: ${(totalMs / 1000).toFixed(1)}s`);
  log.blank();

  if (failedChunks === 0) {
    log.success("Indexing complete!");
  } else if (coverage >= 90) {
    log.warning("Indexing complete with some failures");
  } else {
    log.error("Indexing completed but coverage is low");
  }

  log.info(`Codebase ID: ${codebaseId}`);
  log.divider();

  const result: IndexResult = {
    success: true,
    codebaseId,
    mode,
    stats: {
      ...stats,
      failedChunks,
    },
    timing: {
      totalMs,
    },
  };

  log.blank();
  log.json(result);

  // Exit code based on coverage
  if (failedChunks > 0 && coverage < 90) {
    process.exit(2);
  }
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
