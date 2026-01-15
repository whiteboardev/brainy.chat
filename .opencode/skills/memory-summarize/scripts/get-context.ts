#!/usr/bin/env bun
export {};
/**
 * @fileoverview Retrieves hybrid context combining summaries with recent and relevant memories.
 * This is the recommended way to build LLM prompts: summaries provide compressed old context,
 * recent memories provide raw immediate context, and relevant memories provide query-specific context.
 * The output is saved to a temp file for easy consumption by other tools.
 * Optional QUERY parameter triggers semantic search for relevant memories.
 *
 * @example
 * ```bash
 * bun run get-context.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb
 * bun run get-context.ts 3afb861a-b783-45a6-bba2-4b6d96468aeb "database schema"
 * ```
 */

/** @constant {string} API_URL - BrAIny API endpoint */
const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";

/**
 * @typedef {Object} FormattedSummary
 * @property {string} id - Summary UUID
 * @property {string} type - Summary type
 * @property {number} compressionRatio - Compression achieved
 * @property {string} context - Formatted Markdown content
 */

/**
 * @typedef {Object} Memory
 * @property {string} id - Memory UUID
 * @property {string} content - Memory text
 * @property {number} [similarity] - Similarity score for relevant memories
 */

/**
 * @typedef {Object} ContextResponse
 * @property {boolean} success - Whether the API call succeeded
 * @property {FormattedSummary[]} [summaries] - Compressed historical context
 * @property {Memory[]} [recentMemories] - Raw recent context
 * @property {Memory[]} [relevantMemories] - Query-matched context
 * @property {string} [error] - Error message if failed
 */
interface ContextResponse {
  success: boolean;
  summaries?: { id: string; type: string; compressionRatio: number; context: string }[];
  recentMemories?: { id: string; content: string }[];
  relevantMemories?: { id: string; content: string; similarity?: number }[];
  error?: string;
}

/**
 * Fetches hybrid context and saves to temp file.
 * @returns {Promise<void>}
 * @throws {Error} If API call fails
 */
async function main(): Promise<void> {
  const projectId = process.argv[2];
  const query = process.argv[3];

  if (!projectId) {
    console.log("Usage: bun run get-context.ts PROJECT_ID [QUERY]");
    process.exit(1);
  }

  // Build URL with optional semantic search query
  let url = `${API_URL}/v1/projects/${projectId}/context`;
  if (query) {
    url += `?query=${encodeURIComponent(query)}`;
  }

  const response = await fetch(url);
  const data = (await response.json()) as ContextResponse;

  if (!data.success) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }

  // Output counts for quick overview
  console.log(`Summaries: ${data.summaries?.length ?? 0}`);
  console.log(`Recent Memories: ${data.recentMemories?.length ?? 0}`);
  console.log(`Relevant Memories: ${data.relevantMemories?.length ?? 0}`);

  // List summaries with compression ratios
  if (data.summaries?.length) {
    console.log();
    console.log("Summaries:");
    for (const s of data.summaries) {
      console.log(`  ${s.id} (${s.type}): ${s.compressionRatio.toFixed(2)}x`);
    }
  }

  // Save full response to temp file for consumption by other tools
  const outputFile = `/tmp/brainy-context-${projectId}.json`;
  await Bun.write(outputFile, JSON.stringify(data, null, 2));
  console.log();
  console.log(`Output: ${outputFile}`);
}

main().catch((e) => {
  console.error(`Error: ${e.message}`);
  process.exit(1);
});
