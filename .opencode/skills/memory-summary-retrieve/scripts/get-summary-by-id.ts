#!/usr/bin/env bun
export {};
/**
 * @fileoverview Retrieves a single summary by its UUID.
 * Fetches from the BrAIny API and outputs key metrics to stdout.
 * Saves the full JSON response to a temp file for further processing.
 * Exit code 2 indicates the summary was not found (invalid or deleted UUID).
 * Use this when you have a specific summary ID from a previous operation.
 *
 * @example
 * ```bash
 * bun run get-summary-by-id.ts abc-123-def-456
 * ```
 */

/** @constant {string} API_URL - BrAIny API endpoint */
const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";

/**
 * @typedef {Object} Summary
 * @property {string} id - Summary UUID
 * @property {string} summaryType - Type (coding_session, conversation, custom)
 * @property {Record<string, unknown>} sections - Structured content by type
 * @property {string|null} content - Formatted text version
 * @property {string[]} originalMemoryIds - Source memory UUIDs
 * @property {number} originalTokenCount - Tokens before compression
 * @property {number} compressedTokenCount - Tokens after compression
 * @property {number} compressionRatio - Compression achieved
 * @property {string} model - AI model used for summarization
 * @property {string} createdAt - ISO timestamp of creation
 */
interface Summary {
  id: string;
  summaryType: string;
  sections: Record<string, unknown>;
  content: string | null;
  originalMemoryIds: string[];
  originalTokenCount: number;
  compressedTokenCount: number;
  compressionRatio: number;
  model: string;
  createdAt: string;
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
 * Fetches summary by ID and outputs key metrics.
 * @returns {Promise<void>}
 * @throws {Error} If API call fails
 */
async function main(): Promise<void> {
  const summaryId = process.argv[2];

  if (!summaryId) {
    console.log("Usage: bun run get-summary-by-id.ts SUMMARY_ID");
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

  const s = data.summary;

  // Output human-readable summary of key fields
  console.log(`ID: ${s.id}`);
  console.log(`Type: ${s.summaryType}`);
  console.log(`Compression: ${s.compressionRatio.toFixed(2)}x (${s.originalTokenCount} → ${s.compressedTokenCount} tokens)`);
  console.log(`Memories: ${s.originalMemoryIds.length}`);
  console.log(`Model: ${s.model}`);
  console.log(`Created: ${s.createdAt}`);

  // Save full JSON to temp file for programmatic access
  const outputFile = `/tmp/summary-${summaryId}.json`;
  await Bun.write(outputFile, JSON.stringify(s, null, 2));
  console.log();
  console.log(`File: ${outputFile}`);
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
