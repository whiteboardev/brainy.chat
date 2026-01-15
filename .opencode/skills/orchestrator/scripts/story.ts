#!/usr/bin/env bun
/**
 * Story management CLI for the orchestrator.
 * Creates, lists, and manages stories (feature requests/tasks).
 */

import { apiGet, apiPost, PROJECT_ID } from "../../lib/api";
import { log } from "../../lib/logger";

// ============ Types ============

interface Story {
  id: string;
  projectId: string;
  description: string;
  complexity: string;
  status: string;
  phase: string | null;
  executionMode: string | null;
  grantedPermissions: Record<string, boolean> | null;
  routerTokensUsed: number | null;
  createdAt: string;
  updatedAt: string;
}

interface CreateStoryResponse {
  success: boolean;
  story?: Story;
  error?: string;
}

interface GetStoryResponse {
  success: boolean;
  story?: Story;
  tasks?: Array<{
    id: string;
    description: string;
    status: string;
    currentState: string | null;
  }>;
  error?: string;
}

interface ListStoriesResponse {
  success: boolean;
  stories?: Story[];
  error?: string;
}

// ============ API Functions ============

async function createStory(description: string): Promise<CreateStoryResponse> {
  return apiPost<CreateStoryResponse>(`/v1/projects/${PROJECT_ID}/stories`, {
    description,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

async function getStory(storyId: string): Promise<GetStoryResponse> {
  return apiGet<GetStoryResponse>(`/v1/stories/${storyId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function listStories(status?: string): Promise<ListStoriesResponse> {
  const params = status ? `?status=${status}` : "";
  return apiGet<ListStoriesResponse>(`/v1/projects/${PROJECT_ID}/stories${params}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function cancelStory(storyId: string): Promise<{ success: boolean; error?: string }> {
  return apiPost<{ success: boolean; error?: string }>(`/v1/stories/${storyId}/cancel`, {}).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function setPhase(
  storyId: string,
  phase: string
): Promise<{ success: boolean; error?: string }> {
  return apiPost<{ success: boolean; error?: string }>(`/v1/stories/${storyId}/phase`, {
    phase,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

async function setExecutionMode(
  storyId: string,
  mode: string,
  permissions: Record<string, boolean>
): Promise<{ success: boolean; error?: string }> {
  return apiPost<{ success: boolean; error?: string }>(`/v1/stories/${storyId}/execution-mode`, {
    executionMode: mode,
    grantedPermissions: permissions,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

// ============ CLI Handlers ============

async function handleCreate(args: string[]): Promise<void> {
  const description = args.join(" ");
  if (!description) {
    log.error("Description is required");
    process.exit(1);
  }

  log.step("📝", `Creating story: "${description.slice(0, 50)}..."`);
  const result = await createStory(description);

  if (result.success && result.story) {
    log.success(`Story created: ${result.story.id}`);
    log.info(`Complexity: ${result.story.complexity}`);
    log.info(`Status: ${result.story.status}`);
    log.json(result.story);
  } else {
    log.error(result.error ?? "Failed to create story");
    process.exit(1);
  }
}

async function handleGet(args: string[]): Promise<void> {
  const storyId = args[0];
  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  const result = await getStory(storyId);

  if (result.success && result.story) {
    log.header(`Story: ${result.story.id}`);
    log.info(`Description: ${result.story.description}`);
    log.info(`Status: ${result.story.status}`);
    log.info(`Complexity: ${result.story.complexity}`);
    log.info(`Phase: ${result.story.phase ?? "N/A"}`);
    log.info(`Execution Mode: ${result.story.executionMode ?? "N/A"}`);

    if (result.tasks && result.tasks.length > 0) {
      log.blank();
      log.header("Tasks");
      log.tree(
        result.tasks.map(
          (t) => `[${t.status}] ${t.description.slice(0, 40)}... (state: ${t.currentState ?? "N/A"})`
        )
      );
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Story not found");
    process.exit(1);
  }
}

async function handleList(args: string[]): Promise<void> {
  const { flags } = parseArgs(args);
  const status = flags.status;

  const result = await listStories(status);

  if (result.success && result.stories) {
    log.header(`Stories${status ? ` (${status})` : ""}`);

    if (result.stories.length === 0) {
      log.info("No stories found");
    } else {
      for (const story of result.stories) {
        log.step("📋", `${story.id.slice(0, 8)}... [${story.status}] ${story.description.slice(0, 50)}...`);
        log.info(`  Complexity: ${story.complexity} | Phase: ${story.phase ?? "N/A"}`);
      }
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Failed to list stories");
    process.exit(1);
  }
}

async function handleCancel(args: string[]): Promise<void> {
  const storyId = args[0];
  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  log.step("🚫", `Cancelling story: ${storyId}`);
  const result = await cancelStory(storyId);

  if (result.success) {
    log.success("Story cancelled");
  } else {
    log.error(result.error ?? "Failed to cancel story");
    process.exit(1);
  }
}

async function handleSetPhase(args: string[]): Promise<void> {
  const storyId = args[0];
  const phase = args[1];

  if (!storyId || !phase) {
    log.error("Story ID and phase are required");
    log.info("Valid phases: ideation, planning, ticketing, implementation, permission_gate, execution");
    process.exit(1);
  }

  log.step("🔄", `Setting phase to: ${phase}`);
  const result = await setPhase(storyId, phase);

  if (result.success) {
    log.success(`Phase set to: ${phase}`);
  } else {
    log.error(result.error ?? "Failed to set phase");
    process.exit(1);
  }
}

async function handleSetMode(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const storyId = positional[0];
  const mode = positional[1];

  if (!storyId || !mode) {
    log.error("Story ID and mode are required");
    log.info("Valid modes: autonomous, supervised, manual");
    process.exit(1);
  }

  const permissions: Record<string, boolean> = {
    runCommands: flags.commands === "true",
    installPackages: flags.packages === "true",
    runTests: flags.tests === "true",
    deleteFiles: flags.delete === "true",
    gitOperations: flags.git === "true",
  };

  log.step("🎮", `Setting execution mode: ${mode}`);
  log.info(`Permissions: ${JSON.stringify(permissions)}`);

  const result = await setExecutionMode(storyId, mode, permissions);

  if (result.success) {
    log.success(`Execution mode set to: ${mode}`);
  } else {
    log.error(result.error ?? "Failed to set execution mode");
    process.exit(1);
  }
}

// ============ CLI Entry Point ============

function parseArgs(args: string[]): { positional: string[]; flags: Record<string, string> } {
  const positional: string[] = [];
  const flags: Record<string, string> = {};

  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const flagName = arg.slice(2);
      flags[flagName] = args[i + 1] ?? "true";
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
Story Management CLI

Usage:
  bun story.ts create <description>        Create a new story
  bun story.ts get <storyId>               Get story details with tasks
  bun story.ts list [--status STATUS]      List stories
  bun story.ts cancel <storyId>            Cancel a story
  bun story.ts set-phase <storyId> <phase> Set story phase
  bun story.ts set-mode <storyId> <mode>   Set execution mode with permissions

Phases:
  ideation, planning, ticketing, implementation, permission_gate, execution

Execution Modes:
  autonomous    Editor executes without approval
  supervised    Editor requires approval per task
  manual        Human executes, Editor assists

Permissions (for set-mode):
  --commands true/false    Allow running shell commands
  --packages true/false    Allow installing packages
  --tests true/false       Allow running tests
  --delete true/false      Allow deleting files
  --git true/false         Allow git operations

Examples:
  bun story.ts create "Add user authentication"
  bun story.ts list --status planning
  bun story.ts set-phase abc123 execution
  bun story.ts set-mode abc123 supervised --commands true --tests true
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "--help" || command === "-h") {
    printUsage();
    return;
  }

  switch (command) {
    case "create":
      await handleCreate(args.slice(1));
      break;
    case "get":
      await handleGet(args.slice(1));
      break;
    case "list":
      await handleList(args.slice(1));
      break;
    case "cancel":
      await handleCancel(args.slice(1));
      break;
    case "set-phase":
      await handleSetPhase(args.slice(1));
      break;
    case "set-mode":
      await handleSetMode(args.slice(1));
      break;
    default:
      log.error(`Unknown command: ${command}`);
      printUsage();
      process.exit(1);
  }
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
