#!/usr/bin/env bun
/**
 * BrAIny Memory Client
 *
 * Sends requests to the BrAIny REST API to store and retrieve memories.
 * Used by the remember skill to persist context across sessions.
 */

// --- Configuration ---

/** API base URL, defaults to local development server */
const API_BASE_URL = process.env.BRAINY_URL ?? process.env.BRAINY_API_URL ?? 'http://localhost:3090';

/** User identifier for scoping memories, required for multi-tenancy */
const USER_ID = process.env.BRAINY_USER_ID ?? 'default';

// --- Types ---

/** Classification of memory content */
type MemoryType = 'fact' | 'note' | 'message';

/** Who created the memory */
type AuthorType = 'agent' | 'user';

/** Payload for storing a new memory */
interface StorePayload {
  content: string;
  type: MemoryType;
  authorType: AuthorType;
}

/** API response when storing a memory */
interface StoreResponse {
  success: boolean;
  memoryId?: string;
  skipped?: boolean;
  error?: string;
}

/** A retrieved memory record */
interface Memory {
  id: string;
  content: string;
  type: MemoryType;
  authorType: AuthorType;
  authorId: string;
  createdAt: string;
  similarity?: number;
}

/** API response when retrieving memories */
interface RetrieveResponse {
  success: boolean;
  memories?: Memory[];
  searchMethod?: 'vector' | 'keyword' | 'recent';
  error?: string;
}

// --- API Client ---

/**
 * Stores a memory in the BrAIny system.
 * Duplicates (same user + content) are automatically skipped.
 *
 * @param content - The text content to store
 * @param type - Classification: 'fact' for user info, 'note' for context, 'message' for conversation
 * @param authorType - Who created it: 'agent' or 'user'
 * @returns The created memory ID, or skipped flag if duplicate
 */
async function storeMemory(
  content: string,
  type: MemoryType,
  authorType: AuthorType
): Promise<StoreResponse> {
  const endpoint = `${API_BASE_URL}/v1/users/${USER_ID}/memories`;
  const payload: StorePayload = { content, type, authorType };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  return response.json();
}

/**
 * Retrieves memories from the BrAIny system.
 * With query: performs semantic search (vector similarity, falls back to keyword).
 * Without query: returns recent memories ordered by creation date.
 *
 * @param query - Optional search text for semantic matching
 * @param limit - Maximum number of results (default 10)
 * @returns List of matching memories with optional similarity scores
 */
async function retrieveMemories(
  query?: string,
  limit = 10
): Promise<RetrieveResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set('query', query);

  const endpoint = `${API_BASE_URL}/v1/users/${USER_ID}/memories?${params}`;
  const response = await fetch(endpoint);

  return response.json();
}

// --- CLI Interface ---

/**
 * Parses command line arguments and executes the requested operation.
 * Supports two commands:
 *   store <content> [--type TYPE] [--author AUTHOR]
 *   retrieve [query] [--limit N]
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === '--help' || command === '-h') {
    printUsage();
    return;
  }

  if (command === 'store') {
    await handleStore(args.slice(1));
  } else if (command === 'retrieve') {
    await handleRetrieve(args.slice(1));
  } else {
    console.error(`Unknown command: ${command}`);
    printUsage();
    process.exit(1);
  }
}

/**
 * Handles the store command.
 * Extracts content and optional flags, then stores the memory.
 *
 * @param args - Arguments after 'store': content and optional flags
 */
async function handleStore(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const content = positional.join(' ');

  if (!content) {
    console.error('Error: content is required');
    process.exit(1);
  }

  const type = (flags.type ?? 'note') as MemoryType;
  const authorType = (flags.author ?? 'agent') as AuthorType;

  const result = await storeMemory(content, type, authorType);
  console.log(JSON.stringify(result, null, 2));
}

/**
 * Handles the retrieve command.
 * Extracts optional query and limit, then retrieves memories.
 *
 * @param args - Arguments after 'retrieve': optional query and flags
 */
async function handleRetrieve(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const query = positional.join(' ') || undefined;
  const limit = flags.limit ? parseInt(flags.limit, 10) : 10;

  const result = await retrieveMemories(query, limit);
  console.log(JSON.stringify(result, null, 2));
}

/**
 * Parses CLI arguments into positional args and flag values.
 * Flags use --name value format.
 *
 * @param args - Raw argument list
 * @returns Separated positional arguments and flag map
 */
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

/**
 * Prints usage instructions to stdout.
 */
function printUsage(): void {
  console.log(`
BrAIny Memory Client

Usage:
  bun memory.ts store <content> [--type TYPE] [--author AUTHOR]
  bun memory.ts retrieve [query] [--limit N]

Commands:
  store     Store a memory
  retrieve  Search or list memories

Store options:
  --type    Memory type: fact, note, message (default: note)
  --author  Author type: agent, user (default: agent)

Retrieve options:
  --limit   Max results (default: 10)

Environment:
  BRAINY_URL      API base URL (default: http://localhost:3000)
  BRAINY_USER_ID  User ID for memory scoping (default: default)

Examples:
  bun memory.ts store "User prefers dark mode" --type fact
  bun memory.ts store "Working on auth refactor, files: src/auth/*"
  bun memory.ts retrieve "authentication" --limit 5
  bun memory.ts retrieve
`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
