#!/usr/bin/env bun
/*
 * Available Skills:
 * - index: .opencode/skills/index/scripts/index.ts (current file)
 * - codebase-index: .opencode/skills/codebase/index.ts
 * - orchestrator: .opencode/skills/orchestrator/scripts/task.ts
 * - memory-retrieve: .opencode/skills/memory-retrieve/scripts/retrieve-memories.ts
 * - memory-summarize: .opencode/skills/memory-summarize/scripts/create-summary.ts
 * - memory-summary-retrieve: .opencode/skills/memory-summary-retrieve/scripts/list-summaries.ts
 * - remember: .opencode/skills/remember/scripts/memory.ts
 * - context-preserve: .opencode/skills/context-preserve/scripts/check-context-usage.ts
 */
/**
 * BrAIny Codebase Indexer Client
 *
 * Sends requests to the BrAIny REST API to index and search codebases.
 * Used by the index skill to enable semantic code search.
 */

// --- Configuration ---

/** API base URL, defaults to local development server */
const API_BASE_URL = process.env.BRAINY_URL ?? 'http://localhost:3090';

/** Project ID for organizing codebases */
const PROJECT_ID = process.env.BRAINY_PROJECT_ID ?? '';

// --- Types ---

/** Stats returned from indexing operations */
interface IndexStats {
  totalFiles: number;
  newFiles: number;
  modifiedFiles: number;
  deletedFiles: number;
  totalChunks: number;
  indexedChunks: number;
}

/** Response from index/reindex operations */
interface IndexResponse {
  success: boolean;
  codebaseId?: string;
  stats?: IndexStats;
  error?: string;
}

/** A code chunk from search results */
interface CodeChunk {
  id: string;
  filePath: string;
  startLine: number;
  endLine: number;
  content: string;
  tokenCount: number;
  similarity: number;
  language: string | null;
}

/** Response from search operation */
interface SearchResponse {
  success: boolean;
  chunks?: CodeChunk[];
  totalCount?: number;
  error?: string;
}

/** Codebase metadata */
interface Codebase {
  id: string;
  projectId: string;
  name: string;
  path: string;
  totalFiles: number;
  totalChunks: number;
  lastIndexedAt: string | null;
  createdAt: string;
}

/** Response from list operation */
interface ListResponse {
  success: boolean;
  codebases?: Codebase[];
  error?: string;
}

// --- API Client ---

/**
 * Index a codebase for semantic search.
 *
 * @param path - Absolute path to the codebase directory
 * @param name - Human-readable name for the codebase
 * @returns Index stats including file and chunk counts
 */
async function indexCodebase(path: string, name: string): Promise<IndexResponse> {
  if (!PROJECT_ID) {
    return { success: false, error: 'BRAINY_PROJECT_ID is required' };
  }

  const endpoint = `${API_BASE_URL}/v1/projects/${PROJECT_ID}/codebases`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, path }),
  });

  return response.json();
}

/**
 * Reindex an existing codebase (incremental update).
 *
 * @param codebaseId - ID of the codebase to reindex
 * @returns Index stats showing what changed
 */
async function reindexCodebase(codebaseId: string): Promise<IndexResponse> {
  const endpoint = `${API_BASE_URL}/v1/codebases/${codebaseId}/reindex`;
  const response = await fetch(endpoint, { method: 'POST' });

  return response.json();
}

/**
 * Search for code chunks semantically.
 *
 * @param codebaseId - ID of the codebase to search
 * @param query - Natural language search query
 * @param limit - Maximum results to return
 * @returns Matching code chunks with similarity scores
 */
async function searchCodebase(
  codebaseId: string,
  query: string,
  limit = 10
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    query,
    limit: String(limit),
  });

  const endpoint = `${API_BASE_URL}/v1/codebases/${codebaseId}/search?${params}`;
  const response = await fetch(endpoint);

  return response.json();
}

/**
 * List all codebases in the project.
 *
 * @returns List of indexed codebases
 */
async function listCodebases(): Promise<ListResponse> {
  if (!PROJECT_ID) {
    return { success: false, error: 'BRAINY_PROJECT_ID is required' };
  }

  const endpoint = `${API_BASE_URL}/v1/projects/${PROJECT_ID}/codebases`;
  const response = await fetch(endpoint);

  return response.json();
}

/**
 * Delete a codebase (soft delete).
 *
 * @param codebaseId - ID of the codebase to delete
 * @returns Success status
 */
async function deleteCodebase(codebaseId: string): Promise<{ success: boolean; error?: string }> {
  const endpoint = `${API_BASE_URL}/v1/codebases/${codebaseId}`;
  const response = await fetch(endpoint, { method: 'DELETE' });

  return response.json();
}

// --- CLI Interface ---

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === '--help' || command === '-h') {
    printUsage();
    return;
  }

  switch (command) {
    case 'index':
      await handleIndex(args.slice(1));
      break;
    case 'reindex':
      await handleReindex(args.slice(1));
      break;
    case 'search':
      await handleSearch(args.slice(1));
      break;
    case 'list':
      await handleList();
      break;
    case 'delete':
      await handleDelete(args.slice(1));
      break;
    default:
      console.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
  }
}

async function handleIndex(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const path = positional[0];
  const name = flags.name ?? positional[0]?.split('/').pop() ?? 'unnamed';

  if (!path) {
    console.error('Error: path is required');
    console.error('Usage: bun index.ts index /path/to/project --name "Project Name"');
    process.exit(1);
  }

  console.log(`Indexing ${path} as "${name}"...`);
  const result = await indexCodebase(path, name);

  if (result.success && result.stats) {
    console.log('\nIndexing complete!');
    console.log(`  Codebase ID: ${result.codebaseId}`);
    console.log(`  Files: ${result.stats.totalFiles}`);
    console.log(`  Chunks: ${result.stats.totalChunks}`);
    console.log(`  Indexed: ${result.stats.indexedChunks}`);
  } else {
    console.error('Indexing failed:', result.error);
    process.exit(1);
  }
}

async function handleReindex(args: string[]): Promise<void> {
  const { positional } = parseArgs(args);
  const codebaseId = positional[0];

  if (!codebaseId) {
    // Try to get the first codebase if no ID provided
    const list = await listCodebases();
    if (list.success && list.codebases && list.codebases.length > 0) {
      const first = list.codebases[0];
      console.log(`Reindexing ${first.name} (${first.id})...`);
      const result = await reindexCodebase(first.id);
      printIndexResult(result);
      return;
    }
    console.error('Error: codebaseId is required (no codebases found)');
    process.exit(1);
  }

  console.log(`Reindexing ${codebaseId}...`);
  const result = await reindexCodebase(codebaseId);
  printIndexResult(result);
}

function printIndexResult(result: IndexResponse): void {
  if (result.success && result.stats) {
    console.log('\nReindex complete!');
    console.log(`  New files: ${result.stats.newFiles}`);
    console.log(`  Modified: ${result.stats.modifiedFiles}`);
    console.log(`  Deleted: ${result.stats.deletedFiles}`);
    console.log(`  Total chunks: ${result.stats.totalChunks}`);
  } else {
    console.error('Reindex failed:', result.error);
    process.exit(1);
  }
}

async function handleSearch(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const query = positional.join(' ');
  const limit = flags.limit ? Number.parseInt(flags.limit, 10) : 10;
  const codebaseId = flags.codebase;

  if (!query) {
    console.error('Error: query is required');
    console.error('Usage: bun index.ts search "your query" --limit 10');
    process.exit(1);
  }

  let targetCodebaseId = codebaseId;

  // If no codebase specified, use the first one
  if (!targetCodebaseId) {
    const list = await listCodebases();
    if (list.success && list.codebases && list.codebases.length > 0) {
      targetCodebaseId = list.codebases[0].id;
    } else {
      console.error('Error: no codebases found. Index a codebase first.');
      process.exit(1);
    }
  }

  const result = await searchCodebase(targetCodebaseId, query, limit);

  if (result.success && result.chunks) {
    console.log(`Found ${result.totalCount} results:\n`);
    for (const chunk of result.chunks) {
      console.log(`--- ${chunk.filePath}:${chunk.startLine}-${chunk.endLine} (${chunk.similarity.toFixed(3)}) ---`);
      console.log(chunk.content.slice(0, 500) + (chunk.content.length > 500 ? '...' : ''));
      console.log();
    }
  } else {
    console.error('Search failed:', result.error);
    process.exit(1);
  }
}

async function handleList(): Promise<void> {
  const result = await listCodebases();

  if (result.success && result.codebases) {
    if (result.codebases.length === 0) {
      console.log('No codebases indexed yet.');
      return;
    }

    console.log('Indexed codebases:\n');
    for (const codebase of result.codebases) {
      console.log(`  ${codebase.name}`);
      console.log(`    ID: ${codebase.id}`);
      console.log(`    Path: ${codebase.path}`);
      console.log(`    Files: ${codebase.totalFiles}, Chunks: ${codebase.totalChunks}`);
      console.log(`    Last indexed: ${codebase.lastIndexedAt ?? 'never'}`);
      console.log();
    }
  } else {
    console.error('List failed:', result.error);
    process.exit(1);
  }
}

async function handleDelete(args: string[]): Promise<void> {
  const { positional } = parseArgs(args);
  const codebaseId = positional[0];

  if (!codebaseId) {
    console.error('Error: codebaseId is required');
    process.exit(1);
  }

  const result = await deleteCodebase(codebaseId);

  if (result.success) {
    console.log('Codebase deleted successfully.');
  } else {
    console.error('Delete failed:', result.error);
    process.exit(1);
  }
}

function parseArgs(args: string[]): {
  positional: string[];
  flags: Record<string, string>;
} {
  const positional: string[] = [];
  const flags: Record<string, string> = {};

  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const flagName = arg.slice(2);
      const flagValue = args[i + 1] ?? '';
      flags[flagName] = flagValue;
      i += 2;
    } else {
      positional.push(arg);
      i++;
    }
  }

  return { positional, flags };
}

function printUsage(): void {
  console.log(`
BrAIny Codebase Indexer

Usage:
  bun index.ts index <path> [--name NAME]
  bun index.ts reindex [codebaseId]
  bun index.ts search <query> [--limit N] [--codebase ID]
  bun index.ts list
  bun index.ts delete <codebaseId>

Commands:
  index     Index a new codebase for semantic search
  reindex   Incrementally update an existing codebase
  search    Search for code using natural language
  list      List all indexed codebases
  delete    Remove a codebase from the index

Index options:
  --name    Human-readable name (default: directory name)

Search options:
  --limit     Max results (default: 10)
  --codebase  Codebase ID to search (default: first available)

Environment:
  BRAINY_URL         API base URL (default: http://localhost:3090)
  BRAINY_PROJECT_ID  Project ID for organizing codebases (required)

Examples:
  bun index.ts index /Users/jp/Projects/brainy --name "BrAIny"
  bun index.ts search "embedding service"
  bun index.ts search "how does authentication work" --limit 5
  bun index.ts reindex
  bun index.ts list
`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
