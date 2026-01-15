#!/usr/bin/env bun
export {};
/**
 * @fileoverview Outputs a summary's formatted content as Markdown for LLM context.
 * Only outputs the content field to stdout, making it suitable for piping.
 * Exit code 2 means the summary was not found; exit code 3 means no content exists.
 * Use this to extract LLM-ready context from a summary without JSON parsing.
 * The content is pre-formatted by the summarization service based on summary type.
 *
 * @example
 * ```bash
 * bun run format-summary-context.ts abc-123 > context.md
 * bun run format-summary-context.ts abc-123 | pbcopy
 * ```
 */

/** @constant {string} API_URL - BrAIny API endpoint */
const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";

/**
 * @typedef {Object} Summary
 * @property {string|null} content - Formatted Markdown content
 */
interface Summary {
  content: string | null;
}

/**
 * @typedef {Object} Response
 * @property {boolean} success - Whether the API call succeeded
 * @property {Summary} [summary] - Summary data if found
 * @property {string} [error] - Error message if failed
 */
interface Response {
  success: boolean;
  summary?: Summary;
  error?: string;
}

/**
 * Fetches summary and outputs formatted content to stdout.
 * @returns {Promise<void>}
 * @throws {Error} If API call fails
 */
async function main(): Promise<void> {
  const summaryId = process.argv[2];

  if (!summaryId) {
    console.log("Usage: bun run format-summary-context.ts SUMMARY_ID");
    process.exit(1);
  }

  const response = await fetch(`${API_URL}/v1/summaries/${summaryId}`);
  const data = (await response.json()) as Response;

  if (!data.success) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }

  if (!data.summary) {
    console.error("Summary not found");
    process.exit(2);
  }

  if (!data.summary.content) {
    console.error("Summary has no formatted content");
    process.exit(3);
  }

  // Output only the content for clean piping
  console.log(data.summary.content);
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
