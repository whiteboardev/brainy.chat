#!/usr/bin/env bun
/*
 * @module CodebaseIndex
 * @scope .opencode/skills/codebase-index/lib/scripts
 * @uses fs/promises, path, logger, api
 * @category codebase-index
 * @group index-core
 */
/**
 * Main codebase indexing orchestrator.
 * Validates path, scans codebase, and performs indexing.
 *
 * @example
 * bun run index.ts PROJECT_ID NAME PATH [OPTIONS]
 *
 * @param {string} PROJECT_ID - Project UUID
 * @param {string} NAME - Codebase name
 * @param {string} PATH - Directory path
 * @param {string} [OPTIONS] - --dry-run, --quiet, --validate-only
 * @returns {Promise<void>}
 * @throws {Error} If validation or indexing fails
 */
import { config } from 'dotenv';
import { log } from "../../lib/logger";
import { apiPost, apiGet, PROJECT_ID } from "../../lib/api";
import { resolve } from "path";
import { spawn } from "child_process";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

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

interface CodebasesResponse {
  success: boolean;
  codebases?: Array<{ id: string; path: string; name: string }>;
  error?: string;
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

async function runScript(scriptPath: string, args: string[]): Promise<void> {
  return new Promise((resolveOutput, reject) => {
    const proc = spawn("bun", [scriptPath, ...args], {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "inherit"],
    });

    let stdout = "";

    proc.stdout.on("data", (data) => {
      const output = data.toString();
      stdout += output;
      if (!args.includes("--quiet")) {
        console.log(output.trimEnd());
      }
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolveOutput();
      } else {
        reject(new Error(`Script exited with code ${code}`));
      }
    });

    proc.on("error", reject);
  });
}

async function main(): Promise<void> {
  const projectId = process.argv[2] ?? PROJECT_ID;
  const name = process.argv[3];
  const inputPath = process.argv[4];
  const dryRun = process.argv.includes("--dry-run");
  const validateOnly = process.argv.includes("--validate-only");

  if (!projectId || !name || !inputPath) {
    log.error("Usage: index.ts PROJECT_ID NAME PATH [--dry-run] [--validate-only] [--quiet]");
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

  const scriptsDir = __dirname;

  try {
    log.step("✅", "Validating path...");
    await runScript(`${scriptsDir}/validate-path.ts`, [absolutePath, "--quiet"]);
    log.blank();
  } catch (e) {
    log.error(`Path validation failed: ${e instanceof Error ? e.message : "Unknown error"}`);
    process.exit(1);
  }

  try {
    log.step("🔍", "Scanning codebase...");
    await runScript(`${scriptsDir}/scan-codebase.ts`, [absolutePath, "--quiet"]);
    log.blank();
  } catch (e) {
    log.error(`Codebase scan failed: ${e instanceof Error ? e.message : "Unknown error"}`);
    process.exit(1);
  }

  if (validateOnly) {
    log.success("Validation complete - no changes made");
    process.exit(0);
  }

  if (dryRun) {
    log.warning("DRY RUN - would index codebase");
    log.blank();
    log.json({
      success: true,
      dryRun: true,
      projectId,
      name,
      path: absolutePath,
    });
    return;
  }

  log.step("🚀", "Starting indexing...");
  log.divider();
  log.blank();

  let res: Awaited<ReturnType<typeof apiPost<IndexResponse>>>;

  const checkRes = await apiGet<CodebasesResponse>(`/v1/projects/${projectId}/codebases`);
  const existing = checkRes.ok
    ? checkRes.data?.codebases?.find((c) => c.path === absolutePath)
    : null;

  const mode = existing ? "incremental" : "new";
  log.info(`Mode: ${mode === "new" ? "Full index (new codebase)" : "Incremental update"}`);
  log.blank();

  if (existing) {
    log.step("🔄", "Reindexing existing codebase...");
    res = await apiPost<IndexResponse>(`/v1/codebases/${existing.id}/reindex`, {});
  } else {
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

  if (failedChunks > 0 && coverage < 90) {
    process.exit(2);
  }
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
