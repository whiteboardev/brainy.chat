#!/usr/bin/env bun
export {};
/**
 * @fileoverview Lists all summaries for a project, ordered by creation date (newest first).
 * Provides a quick overview of available summaries with compression metrics.
 * Use this to find summary IDs before retrieving specific ones.
 * The LIMIT parameter controls how many summaries to return (default 50).
 * Empty results indicate no summaries exist; run memory-summarize first.
 *
 * @example
 * ```bash
 * bun run list-summaries.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb 10
 * ```
 */

/** @constant {string} API_URL - BrAIny API endpoint */
const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";

/**
 * @typedef {Object} Summary
 * @property {string} id - Summary UUID
 * @property {string} summaryType - Type (coding_session, conversation, custom)
 * @property {number} compressionRatio - Compression achieved
 * @property {number} originalTokenCount - Tokens before compression
 * @property {number} compressedTokenCount - Tokens after compression
 * @property {string[]} originalMemoryIds - Source memory UUIDs
 * @property {string} createdAt - ISO timestamp of creation
 */
interface Summary {
  id: string;
  summaryType: string;
  compressionRatio: number;
  originalTokenCount: number;
  compressedTokenCount: number;
  originalMemoryIds: string[];
  createdAt: string;
}

/**
 * @typedef {Object} Response
 * @property {boolean} success - Whether the API call succeeded
 * @property {Summary[]} [summaries] - Array of summaries if successful
 * @property {string} [error] - Error message if failed
 */
interface Response {
  success: boolean;
  summaries?: Summary[];
  error?: string;
}

/**
 * Fetches and displays summary list for a project.
 * @returns {Promise<void>}
 * @throws {Error} If API call fails
 */
async function main(): Promise<void> {
  const projectId = process.argv[2];
  const limit = process.argv[3] ?? "50";

  if (!projectId) {
    console.log("Usage: bun run list-summaries.ts PROJECT_ID [LIMIT]");
    process.exit(1);
  }

  const response = await fetch(`${API_URL}/v1/projects/${projectId}/summaries?limit=${limit}`);
  const data = (await response.json()) as Response;

  if (!data.success) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }

  const summaries = data.summaries ?? [];

  if (summaries.length === 0) {
    console.log("No summaries found.");
    console.log("Run memory-summarize skill to create summaries.");
    process.exit(0);
  }

  console.log(`Found: ${summaries.length} summaries`);
  console.log();

  // Output numbered list with key metrics
  for (let i = 0; i < summaries.length; i++) {
    const s = summaries[i];
    console.log(`${i + 1}. ${s.id}`);
    console.log(`   Type: ${s.summaryType}`);
    console.log(`   Compression: ${s.compressionRatio.toFixed(2)}x (${s.originalTokenCount} → ${s.compressedTokenCount})`);
    console.log(`   Memories: ${s.originalMemoryIds.length}`);
    console.log(`   Created: ${s.createdAt}`);
    console.log();
  }
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
