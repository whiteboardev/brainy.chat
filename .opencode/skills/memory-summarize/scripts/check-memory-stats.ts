#!/usr/bin/env bun
export {};
/**
 * @fileoverview Checks memory statistics to determine if summarization is needed.
 * Fetches all memories for a project, calculates token estimates, and compares against thresholds.
 * Uses exit codes to signal state: 2 = below threshold, 3 = above threshold.
 * This enables shell scripts to branch based on the result without parsing output.
 * Run with --show-compression to also display existing summary statistics.
 *
 * @example
 * ```bash
 * bun run check-memory-stats.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb --show-compression
 * ```
 */

/** @constant {string} API_URL - BrAIny API endpoint */
const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";

/** @constant {number} THRESHOLD_COUNT - Memory count that triggers summarization */
const THRESHOLD_COUNT = parseInt(process.env.SUMMARIZATION_AUTO_TRIGGER_COUNT ?? "50", 10);

/** @constant {number} THRESHOLD_TOKENS - Token estimate that triggers summarization */
const THRESHOLD_TOKENS = parseInt(process.env.SUMMARIZATION_AUTO_TRIGGER_TOKENS ?? "40000", 10);

/**
 * @typedef {Object} Memory
 * @property {string} id - Memory UUID
 * @property {string} content - Memory text content
 */
interface Memory {
  id: string;
  content: string;
}

/**
 * @typedef {Object} Summary
 * @property {string} summaryType - Type of summary (coding_session, conversation, custom)
 * @property {number} compressionRatio - Ratio of original to compressed tokens
 * @property {number} originalTokenCount - Token count before compression
 * @property {number} compressedTokenCount - Token count after compression
 */
interface Summary {
  summaryType: string;
  compressionRatio: number;
  originalTokenCount: number;
  compressedTokenCount: number;
}

/**
 * @typedef {Object} MemoriesResponse
 * @property {boolean} success - Whether the API call succeeded
 * @property {Memory[]} [memories] - Array of memories if successful
 * @property {string} [error] - Error message if failed
 */
interface MemoriesResponse {
  success: boolean;
  memories?: Memory[];
  error?: string;
}

/**
 * @typedef {Object} SummariesResponse
 * @property {boolean} success - Whether the API call succeeded
 * @property {Summary[]} [summaries] - Array of summaries if successful
 */
interface SummariesResponse {
  success: boolean;
  summaries?: Summary[];
}

/**
 * Fetches memory statistics and evaluates against thresholds.
 * Outputs human-readable stats and recommendation.
 * @returns {Promise<void>}
 * @throws {Error} If API call fails
 */
async function main(): Promise<void> {
  const projectId = process.argv[2];
  const showCompression = process.argv.includes("--show-compression");

  if (!projectId) {
    console.log("Usage: bun run check-memory-stats.ts PROJECT_ID [--show-compression]");
    process.exit(1);
  }

  // Fetch all memories (limit 1000 covers most projects)
  const response = await fetch(`${API_URL}/v1/projects/${projectId}/memories?limit=1000`);
  const data = (await response.json()) as MemoriesResponse;

  if (!data.success) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }

  const memories = data.memories ?? [];
  const count = memories.length;

  // Estimate tokens: ~4 characters per token for English text
  const chars = memories.reduce((sum, m) => sum + m.content.length, 0);
  const tokens = Math.ceil(chars / 4);

  console.log(`Memory Count: ${count}`);
  console.log(`Total Characters: ${chars.toLocaleString()}`);
  console.log(`Estimated Tokens: ${tokens.toLocaleString()}`);
  console.log();

  // Evaluate against thresholds
  const aboveCount = count >= THRESHOLD_COUNT;
  const aboveTokens = tokens >= THRESHOLD_TOKENS;

  if (aboveCount) {
    console.log(`⚠️  Memory count exceeds threshold (${THRESHOLD_COUNT})`);
  }
  if (aboveTokens) {
    console.log(`⚠️  Token estimate exceeds threshold (${THRESHOLD_TOKENS.toLocaleString()})`);
  }

  if (aboveCount || aboveTokens) {
    console.log("Recommendation: Run summarization");
  } else {
    console.log("✓ Below thresholds. No action needed.");
  }

  // Optionally show existing compression stats
  if (showCompression) {
    console.log();
    const summariesResponse = await fetch(`${API_URL}/v1/projects/${projectId}/summaries?limit=10`);
    const summariesData = (await summariesResponse.json()) as SummariesResponse;

    if (summariesData.success && summariesData.summaries?.length) {
      console.log(`Existing Summaries: ${summariesData.summaries.length}`);
      for (const s of summariesData.summaries) {
        console.log(
          `  ${s.summaryType}: ${s.compressionRatio.toFixed(2)}x (${s.originalTokenCount} → ${s.compressedTokenCount})`
        );
      }
    } else {
      console.log("No existing summaries.");
    }
  }

  // Exit code signals threshold state for shell script branching
  process.exit(aboveCount || aboveTokens ? 3 : 2);
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
