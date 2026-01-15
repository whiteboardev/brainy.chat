#!/usr/bin/env bun
import { config } from 'dotenv';
/**
 * Validates a codebase path and estimates indexing scope.
 *
 * Exit: 0 = valid, 1 = invalid
 */
import { log } from "../lib/logger";
import { readdir, stat } from "fs/promises";
import { join, extname, resolve } from "path";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

// Config
const INCLUDED_EXTENSIONS = (process.env.INDEX_EXTENSIONS ?? ".ts,.js,.py,.go,.rs,.md")
  .split(",")
  .map((e) => e.trim());
const EXCLUDED_DIRS = new Set(
  (process.env.INDEX_EXCLUDE_DIRS ?? "node_modules,.git,dist,build")
    .split(",")
    .map((d) => d.trim())
);
const CHUNK_SIZE = parseInt(process.env.INDEX_CHUNK_SIZE ?? "100", 10);

interface ValidationResult {
  valid: boolean;
  path: string;
  absolutePath: string;
  fileCount: number;
  indexableCount: number;
  estimatedChunks: number;
  totalBytes: number;
  languages: Record<string, number>;
  errors: string[];
}

const LANG_MAP: Record<string, string> = {
  ".ts": "TypeScript",
  ".tsx": "TypeScript",
  ".js": "JavaScript",
  ".jsx": "JavaScript",
  ".py": "Python",
  ".go": "Go",
  ".rs": "Rust",
  ".md": "Markdown",
  ".json": "JSON",
  ".yaml": "YAML",
  ".yml": "YAML",
};

async function scanDirectory(
  dir: string,
  result: { files: string[]; indexable: string[]; bytes: number; languages: Record<string, number> }
): Promise<void> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) {
          await scanDirectory(fullPath, result);
        }
      } else if (entry.isFile()) {
        result.files.push(fullPath);
        const ext = extname(entry.name).toLowerCase();

        if (INCLUDED_EXTENSIONS.includes(ext)) {
          result.indexable.push(fullPath);
          const fileStat = await stat(fullPath);
          result.bytes += fileStat.size;

          const lang = LANG_MAP[ext] ?? ext;
          result.languages[lang] = (result.languages[lang] ?? 0) + 1;
        }
      }
    }
  } catch (e) {
    // Skip unreadable directories
  }
}

async function main() {
  const inputPath = process.argv[2];

  if (!inputPath) {
    log.error("Usage: validate-path.ts PATH [--quiet]");
    process.exit(1);
  }

  const absolutePath = resolve(inputPath);
  const errors: string[] = [];

  log.step("🔎", "Validating codebase path...");
  log.info(`Path: ${inputPath}`);
  log.info(`Absolute: ${absolutePath}`);
  log.blank();

  // Check path exists
  try {
    const pathStat = await stat(absolutePath);
    if (!pathStat.isDirectory()) {
      errors.push("Path is not a directory");
    }
  } catch {
    errors.push("Path does not exist");
  }

  if (errors.length > 0) {
    log.error(errors.join(", "));
    log.blank();
    log.json({
      valid: false,
      path: inputPath,
      absolutePath,
      fileCount: 0,
      indexableCount: 0,
      estimatedChunks: 0,
      totalBytes: 0,
      languages: {},
      errors,
    } satisfies ValidationResult);
    process.exit(1);
  }

  // Scan directory
  log.step("📁", "Scanning directory...");
  const scanResult = { files: [] as string[], indexable: [] as string[], bytes: 0, languages: {} as Record<string, number> };
  await scanDirectory(absolutePath, scanResult);

  const indexablePercent = scanResult.files.length > 0
    ? Math.round((scanResult.indexable.length / scanResult.files.length) * 100)
    : 0;

  // Estimate chunks (rough: ~50 lines avg per file, divide by chunk size)
  const estimatedChunks = Math.ceil((scanResult.indexable.length * 50) / CHUNK_SIZE);

  log.tree([
    `Total files: ${scanResult.files.length}`,
    `Indexable: ${scanResult.indexable.length} (${indexablePercent}%)`,
    `Estimated chunks: ~${estimatedChunks.toLocaleString()}`,
    `Total size: ${(scanResult.bytes / 1024 / 1024).toFixed(2)} MB`,
  ]);
  log.blank();

  // Language breakdown
  const sortedLangs = Object.entries(scanResult.languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (sortedLangs.length > 0) {
    log.info("Languages detected:");
    log.tree(
      sortedLangs.map(([lang, count]) => {
        const pct = Math.round((count / scanResult.indexable.length) * 100);
        return `${lang}: ${count} files (${pct}%)`;
      })
    );
    log.blank();
  }

  log.success("Path validated successfully");

  const result: ValidationResult = {
    valid: true,
    path: inputPath,
    absolutePath,
    fileCount: scanResult.files.length,
    indexableCount: scanResult.indexable.length,
    estimatedChunks,
    totalBytes: scanResult.bytes,
    languages: scanResult.languages,
    errors: [],
  };

  log.blank();
  log.json(result);
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
