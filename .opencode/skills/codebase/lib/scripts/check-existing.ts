#!/usr/bin/env bun
import { config } from 'dotenv';
/**
 * Checks if a codebase already exists for a project/path.
 *
 * Exit: 0 = exists, 2 = not found
 */
import { log } from "../lib/logger";
import { apiGet } from "../lib/api";
import { resolve } from "path";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

interface Codebase {
  id: string;
  name: string;
  path: string;
  totalFiles: number;
  totalChunks: number;
  lastIndexedAt: string;
}

interface CodebasesResponse {
  success: boolean;
  codebases?: Codebase[];
  error?: string;
}

interface CheckResult {
  exists: boolean;
  codebaseId: string | null;
  name: string | null;
  lastIndexed: string | null;
  stats: {
    totalFiles: number;
    totalChunks: number;
  } | null;
}

async function main() {
  const projectId = process.argv[2];
  const inputPath = process.argv[3];

  if (!projectId || !inputPath) {
    log.error("Usage: check-existing.ts PROJECT_ID PATH [--quiet]");
    process.exit(1);
  }

  const absolutePath = resolve(inputPath);

  log.step("🔍", "Checking for existing codebase...");
  log.info(`Project: ${projectId}`);
  log.info(`Path: ${absolutePath}`);
  log.blank();

  const res = await apiGet<CodebasesResponse>(`/v1/projects/${projectId}/codebases`);

  if (!res.ok || !res.data?.success) {
    log.error(res.error ?? res.data?.error ?? "Failed to fetch codebases");
    process.exit(1);
  }

  const codebases = res.data.codebases ?? [];
  const existing = codebases.find((c) => c.path === absolutePath);

  if (!existing) {
    log.info("No existing codebase found for this path");
    log.info("Recommendation: Full index");
    log.blank();

    const result: CheckResult = {
      exists: false,
      codebaseId: null,
      name: null,
      lastIndexed: null,
      stats: null,
    };

    log.json(result);
    process.exit(2);
  }

  // Calculate age
  const lastIndexed = new Date(existing.lastIndexedAt);
  const ageHours = Math.round((Date.now() - lastIndexed.getTime()) / (1000 * 60 * 60));
  const ageDisplay = ageHours < 1 ? "< 1 hour ago" : `${ageHours} hours ago`;

  log.step("📚", "Found existing codebase!");
  log.tree([
    `ID: ${existing.id}`,
    `Name: ${existing.name}`,
    `Last indexed: ${ageDisplay}`,
    `Files: ${existing.totalFiles}`,
    `Chunks: ${existing.totalChunks}`,
  ]);
  log.blank();
  log.info("Recommendation: Incremental update");

  const result: CheckResult = {
    exists: true,
    codebaseId: existing.id,
    name: existing.name,
    lastIndexed: existing.lastIndexedAt,
    stats: {
      totalFiles: existing.totalFiles,
      totalChunks: existing.totalChunks,
    },
  };

  log.blank();
  log.json(result);
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
