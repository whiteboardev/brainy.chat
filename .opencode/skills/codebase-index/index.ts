#!/usr/bin/env bun
/*
 * @module CodebaseIndex
 * @scope .opencode/skills/codebase-index
 * @uses lib/scripts/index, logger
 * @category codebase-index
 * @group entry-point
 */
/**
 * Main entry point for codebase-index skill.
 * Orchestrates validation, scanning, and indexing.
 *
 * @example
 * bun run index.ts PROJECT_ID NAME PATH [OPTIONS]
 *
 * @param {string} PROJECT_ID - Project UUID
 * @param {string} NAME - Codebase name
 * @param {string} PATH - Directory path
 * @param {string} [OPTIONS] - --dry-run, --validate-only, --quiet
 * @returns {Promise<void>}
 * @throws {Error} If execution fails
 */
import { config } from 'dotenv';
import { log } from "./lib/logger";
import { spawn } from "child_process";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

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

function showUsage(): void {
  log.info("Codebase Indexing - Index project files for semantic search");
  log.blank();
  log.info("Usage:");
  log.info("  bun .opencode/skills/codebase-index/index.ts PROJECT_ID NAME PATH [OPTIONS]");
  log.blank();
  log.info("Arguments:");
  log.info("  PROJECT_ID  - Project UUID (uses BRAINY_PROJECT_ID env if omitted)");
  log.info("  NAME        - Codebase name (e.g., 'BrAIny', 'frontend')");
  log.info("  PATH        - Directory path to index");
  log.blank();
  log.info("Options:");
  log.info("  --dry-run       - Preview without making changes");
  log.info("  --validate-only - Only validate path and scan, no indexing");
  log.info("  --quiet         - JSON output only");
  log.blank();
  log.info("Examples:");
  log.info("  # Index BrAIny codebase");
  log.info("  bun .opencode/skills/codebase-index/index.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb BrAIny /path/to/BrAIny");
  log.blank();
  log.info("  # Validate and scan only");
  log.info("  bun .opencode/skills/codebase-index/index.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb MyProject /path/to/project --validate-only");
  log.blank();
  log.info("  # Dry run preview");
  log.info("  bun .opencode/skills/codebase-index/index.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb MyProject /path/to/project --dry-run");
  log.blank();
}

function showSubcommands(): void {
  log.info("Subcommands (run directly):");
  log.blank();
  log.info("  # Validate path");
  log.info("  bun .opencode/skills/codebase-index/lib/scripts/validate-path.ts PATH");
  log.blank();
  log.info("  # Scan codebase for language analysis");
  log.info("  bun .opencode/skills/codebase-index/lib/scripts/scan-codebase.ts PATH");
  log.blank();
}

async function runIndexScript(args: string[]): Promise<IndexResult> {
  return new Promise((resolveResult, reject) => {
    const scriptPath = `${__dirname}/lib/scripts/index.ts`;
    const proc = spawn("bun", [scriptPath, ...args], {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => {
      stdout += data.toString();
      console.log(data.toString().trimEnd());
    });

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
      console.error(data.toString().trimEnd());
    });

    proc.on("close", (code) => {
      if (args.includes("--validate-only")) {
        if (code === 0) {
          resolveResult({ success: true, codebaseId: "", mode: "new", stats: { totalFiles: 0, newFiles: 0, modifiedFiles: 0, deletedFiles: 0, totalChunks: 0, indexedChunks: 0, failedChunks: 0 }, timing: { totalMs: 0 } });
        } else {
          reject(new Error(stderr || `Script exited with code ${code}`));
        }
        return;
      }

      if (args.includes("--dry-run")) {
        if (code === 0) {
          resolveResult({ success: true, codebaseId: "", mode: "new", stats: { totalFiles: 0, newFiles: 0, modifiedFiles: 0, deletedFiles: 0, totalChunks: 0, indexedChunks: 0, failedChunks: 0 }, timing: { totalMs: 0 } });
        } else {
          reject(new Error(stderr || `Script exited with code ${code}`));
        }
        return;
      }

      try {
        const jsonMatch = stdout.match(/\{[\s\S]*\}$/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]) as IndexResult;
          if (code === 0 || code === 2) {
            resolveResult(result);
          } else {
            reject(new Error(result.success ? "Partial failure" : "Indexing failed"));
          }
        } else if (code === 0) {
          reject(new Error("No JSON output found"));
        } else {
          reject(new Error(stderr || `Script exited with code ${code}`));
        }
      } catch {
        reject(new Error(stderr || `Failed to parse output`));
      }
    });

    proc.on("error", reject);
  });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    showUsage();
    showSubcommands();
    process.exit(0);
  }

  if (args[0] === "validate-path") {
    const subArgs = args.slice(1);
    if (subArgs.length === 0) {
      log.error("Usage: index.ts validate-path PATH [--quiet]");
      process.exit(1);
    }
    const proc = spawn("bun", [`${__dirname}/lib/scripts/validate-path.ts`, ...subArgs], {
      stdio: "inherit",
    });
    proc.on("exit", (code) => process.exit(code ?? 1));
    return;
  }

  if (args[0] === "scan-codebase") {
    const subArgs = args.slice(1);
    if (subArgs.length === 0) {
      log.error("Usage: index.ts scan-codebase PATH [--quiet]");
      process.exit(1);
    }
    const proc = spawn("bun", [`${__dirname}/lib/scripts/scan-codebase.ts`, ...subArgs], {
      stdio: "inherit",
    });
    proc.on("exit", (code) => process.exit(code ?? 1));
    return;
  }

  try {
    await runIndexScript(args);
  } catch (e) {
    log.error(e instanceof Error ? e.message : "Unknown error");
    process.exit(1);
  }
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
