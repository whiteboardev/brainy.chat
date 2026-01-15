#!/usr/bin/env bun
/*
 * @module Logger
 * @scope .opencode/skills/codebase-index/lib
 * @category Utils
 * @group logging-core
 */
/**
 * Shared logging utilities for skill scripts.
 * Default: verbose output. Use --quiet for JSON-only.
 *
 * @example
 * log.header("Codebase Indexing");
 * log.info("Processing file...");
 * log.success("Complete!");
 */
const QUIET = process.argv.includes("--quiet");

export const log = {
  header: (text: string): void => {
    if (QUIET) return;
    console.log(`\n━━━ ${text} ━━━`);
  },

  step: (emoji: string, text: string): void => {
    if (QUIET) return;
    console.log(`${emoji} ${text}`);
  },

  info: (text: string, indent = 3): void => {
    if (QUIET) return;
    console.log(`${" ".repeat(indent)}${text}`);
  },

  tree: (items: string[], indent = 3): void => {
    if (QUIET) return;
    const pad = " ".repeat(indent);
    items.forEach((item, i) => {
      const prefix = i === items.length - 1 ? "└─" : "├─";
      console.log(`${pad}${prefix} ${item}`);
    });
  },

  progress: (label: string, current: number, total: number): void => {
    if (QUIET) return;
    const width = 20;
    const filled = Math.round((current / total) * width);
    const bar = "█".repeat(filled) + "░".repeat(width - filled);
    const pct = ((current / total) * 100).toFixed(0);
    console.log(`   ${label.padEnd(12)} ${bar} ${current}/${total} (${pct}%)`);
  },

  success: (text: string): void => {
    if (QUIET) return;
    console.log(`✅ ${text}`);
  },

  warning: (text: string): void => {
    if (QUIET) return;
    console.log(`⚠️  ${text}`);
  },

  error: (text: string): void => {
    console.error(`❌ ${text}`);
  },

  json: (data: unknown): void => {
    console.log(JSON.stringify(data, null, 2));
  },

  divider: (): void => {
    if (QUIET) return;
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  },

  blank: (): void => {
    if (QUIET) return;
    console.log();
  },
};
