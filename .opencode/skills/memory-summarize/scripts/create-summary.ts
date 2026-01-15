#!/usr/bin/env bun
export {};
/**
 * @fileoverview Creates a memory summary by calling the BrAIny summarization API.
 * Validates input parameters, sends the request, and outputs compression metrics.
 * Exit code 2 warns of low compression ratio (< 2.0) which may indicate poor quality.
 * The RETAIN_LAST_N parameter controls how many recent memories stay unsummarized.
 * This preserves immediate context while compressing older memories.
 *
 * @example
 * ```bash
 * bun run create-summary.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb coding_session
 * bun run create-summary.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb custom "Extract all API changes"
 * ```
 */

/** @constant {string} API_URL - BrAIny API endpoint */
const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";

/** @constant {number} RETAIN_LAST_N - Number of recent memories to keep unsummarized */
const RETAIN_LAST_N = parseInt(process.env.RETAIN_LAST_N ?? "6", 10);

/**
 * @typedef {Object} SummaryData
 * @property {number} compressionRatio - Ratio of original to compressed tokens
 * @property {number} originalTokenCount - Token count before compression
 * @property {number} compressedTokenCount - Token count after compression
 */

/**
 * @typedef {Object} SummaryResponse
 * @property {boolean} success - Whether the API call succeeded
 * @property {string} [summaryId] - UUID of created summary
 * @property {SummaryData} [summary] - Summary metrics
 * @property {string[]} [summarizedMemoryIds] - IDs of memories that were compressed
 * @property {string[]} [retainedMemoryIds] - IDs of memories kept raw
 * @property {string} [error] - Error message if failed
 */
interface SummaryResponse {
  success: boolean;
  summaryId?: string;
  summary?: {
    compressionRatio: number;
    originalTokenCount: number;
    compressedTokenCount: number;
  };
  summarizedMemoryIds?: string[];
  retainedMemoryIds?: string[];
  error?: string;
}

/**
 * Validates input, calls summarization API, and outputs results.
 * @returns {Promise<void>}
 * @throws {Error} If API call fails or input is invalid
 */
async function main(): Promise<void> {
  const projectId = process.argv[2];
  const summaryType = process.argv[3] ?? "coding_session";
  const customPrompt = process.argv[4];

  // Validate required input
  if (!projectId) {
    console.log("Usage: bun run create-summary.ts PROJECT_ID TYPE [CUSTOM_PROMPT]");
    console.log("TYPE: coding_session | conversation | custom");
    process.exit(1);
  }

  // Validate summary type against allowed values
  const validTypes = ["coding_session", "conversation", "custom"];
  if (!validTypes.includes(summaryType)) {
    console.error(`Invalid TYPE. Must be: ${validTypes.join(" | ")}`);
    process.exit(1);
  }

  // Custom type requires a prompt
  if (summaryType === "custom" && !customPrompt) {
    console.error("CUSTOM_PROMPT required when TYPE=custom");
    process.exit(1);
  }

  // Build request payload
  const payload: Record<string, unknown> = {
    summaryType,
    retainLastN: RETAIN_LAST_N,
  };
  if (customPrompt) {
    payload.customPrompt = customPrompt;
  }

  // Call summarization API
  const response = await fetch(`${API_URL}/v1/projects/${projectId}/summaries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as SummaryResponse;

  if (!data.success || !data.summary) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }

  const { summary, summaryId, summarizedMemoryIds, retainedMemoryIds } = data;

  // Calculate percentage reduction for human readability
  const reduction = ((1 - summary.compressedTokenCount / summary.originalTokenCount) * 100).toFixed(1);

  // Output structured results
  console.log(`Summary ID: ${summaryId}`);
  console.log(`Compression Ratio: ${summary.compressionRatio.toFixed(2)}x`);
  console.log(`Token Reduction: ${reduction}%`);
  console.log(`  Original: ${summary.originalTokenCount.toLocaleString()} tokens`);
  console.log(`  Compressed: ${summary.compressedTokenCount.toLocaleString()} tokens`);
  console.log(`Memories:`);
  console.log(`  Summarized: ${summarizedMemoryIds?.length ?? 0}`);
  console.log(`  Retained: ${retainedMemoryIds?.length ?? 0}`);

  // Warn if compression ratio is below quality threshold
  if (summary.compressionRatio < 2.0) {
    console.log();
    console.log(`⚠️  Low compression ratio (${summary.compressionRatio.toFixed(2)}x < 2.0)`);
    process.exit(2);
  }
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
