#!/usr/bin/env bun
/*
 * @module CodebaseIndex
 * @scope .opencode/skills/codebase-index/lib/scripts
 * @uses fs/promises, path, logger
 * @category codebase-index
 * @group scanning
 */
/**
 * Scans directory for file/language analysis.
 * Counts files, detects languages, and estimates chunk count.
 *
 * @example
 * bun run scan-codebase.ts PATH [--quiet]
 *
 * @param {string} PATH - Directory path to scan
 * @param {string} [OPTIONS] - --quiet
 * @returns {Promise<void>}
 * @throws {Error} If scanning fails
 */
import { config } from 'dotenv';
import { log } from "../../lib/logger";
import { readdir, stat } from "fs/promises";
import { join, extname, resolve } from "path";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

const INCLUDED_EXTENSIONS = (process.env.INDEX_EXTENSIONS ?? ".ts,.js,.py,.go,.rs,.md,.tsx,.jsx")
  .split(",")
  .map((e) => e.trim());

const EXCLUDED_DIRS = new Set(
  (process.env.INDEX_EXCLUDE_DIRS ?? "node_modules,.git,dist,build,target,.next")
    .split(",")
    .map((d) => d.trim())
);

const CHUNK_SIZE = parseInt(process.env.INDEX_CHUNK_SIZE ?? "100", 10);

interface ScanResult {
  path: string;
  absolutePath: string;
  totalFiles: number;
  indexableFiles: number;
  indexablePercent: number;
  estimatedChunks: number;
  totalBytes: number;
  totalSizeMb: number;
  languages: Record<string, number>;
  languageBreakdown: Array<{ language: string; count: number; percent: number }>;
}

const LANG_MAP: Record<string, string> = {
  ".ts": "TypeScript",
  ".tsx": "TypeScript",
  ".js": "JavaScript",
  ".jsx": "JavaScript",
  ".py": "Python",
  ".go": "Go",
  ".rs": "Rust",
  ".java": "Java",
  ".kt": "Kotlin",
  ".c": "C",
  ".cpp": "C++",
  ".h": "C",
  ".hpp": "C++",
  ".cs": "C#",
  ".swift": "Swift",
  ".rb": "Ruby",
  ".php": "PHP",
  ".md": "Markdown",
  ".json": "JSON",
  ".yaml": "YAML",
  ".yml": "YAML",
  ".toml": "TOML",
  ".xml": "XML",
  ".sql": "SQL",
  ".sh": "Shell",
  ".bash": "Shell",
  ".zsh": "Shell",
  ".ps1": "PowerShell",
  ".lua": "Lua",
  ".dart": "Dart",
  ".scala": "Scala",
  ".clj": "Clojure",
  ".hs": "Haskell",
  ".elm": "Elm",
  ".svelte": "Svelte",
  ".vue": "Vue",
};

interface ScanData {
  files: string[];
  indexable: string[];
  bytes: number;
  languages: Record<string, number>;
}

async function scanDirectory(dir: string, data: ScanData): Promise<void> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) {
          await scanDirectory(fullPath, data);
        }
      } else if (entry.isFile()) {
        data.files.push(fullPath);
        const ext = extname(entry.name).toLowerCase();

        if (INCLUDED_EXTENSIONS.includes(ext)) {
          data.indexable.push(fullPath);
          const fileStat = await stat(fullPath);
          data.bytes += fileStat.size;

          const lang = LANG_MAP[ext] ?? ext.replace(".", "").toUpperCase();
          data.languages[lang] = (data.languages[lang] ?? 0) + 1;
        }
      }
    }
  } catch {
  }
}

async function main(): Promise<void> {
  const inputPath = process.argv[2];

  if (!inputPath) {
    log.error("Usage: scan-codebase.ts PATH [--quiet]");
    process.exit(1);
  }

  const absolutePath = resolve(inputPath);

  log.step("📁", "Scanning codebase...");
  log.info(`Path: ${absolutePath}`);
  log.blank();

  const data: ScanData = {
    files: [],
    indexable: [],
    bytes: 0,
    languages: {},
  };

  await scanDirectory(absolutePath, data);

  const indexablePercent = data.files.length > 0
    ? Math.round((data.indexable.length / data.files.length) * 100)
    : 0;

  const estimatedChunks = Math.ceil((data.indexable.length * 50) / CHUNK_SIZE);
  const totalSizeMb = data.bytes / 1024 / 1024;

  log.tree([
    `Total files: ${data.files.length}`,
    `Indexable: ${data.indexable.length} (${indexablePercent}%)`,
    `Estimated chunks: ~${estimatedChunks.toLocaleString()}`,
    `Total size: ${totalSizeMb.toFixed(2)} MB`,
  ]);
  log.blank();

  const languageBreakdown = Object.entries(data.languages)
    .map(([language, count]) => ({
      language,
      count,
      percent: Math.round((count / data.indexable.length) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  if (languageBreakdown.length > 0) {
    log.info("Languages detected:");
    log.tree(
      languageBreakdown.slice(0, 8).map((l) => `${l.language}: ${l.count} files (${l.percent}%)`)
    );
    log.blank();
  }

  log.success("Codebase scan complete");

  const result: ScanResult = {
    path: inputPath,
    absolutePath,
    totalFiles: data.files.length,
    indexableFiles: data.indexable.length,
    indexablePercent,
    estimatedChunks,
    totalBytes: data.bytes,
    totalSizeMb,
    languages: data.languages,
    languageBreakdown,
  };

  log.blank();
  log.json(result);
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
