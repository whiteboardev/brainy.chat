#!/usr/bin/env bun
/**
 * Shared logging utilities for skill scripts.
 * Default: verbose output. Use --quiet for JSON-only.
 */

const QUIET = process.argv.includes("--quiet");

export const log = {
  /** Section header with divider */
  header: (text: string) => {
    if (QUIET) return;
    console.log(`\n━━━ ${text} ━━━`);
  },

  /** Step with emoji prefix */
  step: (emoji: string, text: string) => {
    if (QUIET) return;
    console.log(`${emoji} ${text}`);
  },

  /** Indented info line */
  info: (text: string, indent = 3) => {
    if (QUIET) return;
    console.log(`${" ".repeat(indent)}${text}`);
  },

  /** Tree-style list (auto-detects last item) */
  tree: (items: string[], indent = 3) => {
    if (QUIET) return;
    const pad = " ".repeat(indent);
    items.forEach((item, i) => {
      const prefix = i === items.length - 1 ? "└─" : "├─";
      console.log(`${pad}${prefix} ${item}`);
    });
  },

  /** Static progress bar */
  progress: (label: string, current: number, total: number) => {
    if (QUIET) return;
    const width = 20;
    const filled = Math.round((current / total) * width);
    const bar = "█".repeat(filled) + "░".repeat(width - filled);
    const pct = ((current / total) * 100).toFixed(0);
    console.log(`   ${label.padEnd(12)} ${bar} ${current}/${total} (${pct}%)`);
  },

  /** Success message */
  success: (text: string) => {
    if (QUIET) return;
    console.log(`✅ ${text}`);
  },

  /** Warning message */
  warning: (text: string) => {
    if (QUIET) return;
    console.log(`⚠️  ${text}`);
  },

  /** Error message (always prints) */
  error: (text: string) => {
    console.error(`❌ ${text}`);
  },

  /** JSON output (ignores quiet - for script chaining) */
  json: (data: unknown) => {
    console.log(JSON.stringify(data, null, 2));
  },

  /** Full-width divider */
  divider: () => {
    if (QUIET) return;
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  },

  /** Blank line */
  blank: () => {
    if (QUIET) return;
    console.log();
  },
};
