#!/usr/bin/env bun
/**
 * Delegate an approved task to the Editor.
 * Sets up the state machine and transitions task to executing state.
 */

import { apiGet, apiPost } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import {
  parseStateMachine,
  validateStateMachine,
  type StateMachine,
} from "../../skills/lib/state-machine";

// ============ Types ============

interface Task {
  id: string;
  storyId: string;
  description: string;
  status: string;
  stateMachine: StateMachine | null;
  currentState: string | null;
}

interface Story {
  id: string;
  phase: string | null;
  executionMode: string | null;
  grantedPermissions: Record<string, boolean> | null;
}

interface GetTaskResponse {
  success: boolean;
  task?: Task;
  error?: string;
}

interface GetStoryResponse {
  success: boolean;
  story?: Story;
  error?: string;
}

interface UpdateResponse {
  success: boolean;
  task?: Task;
  message?: string;
  error?: string;
}

// ============ API Functions ============

async function getTask(taskId: string): Promise<GetTaskResponse> {
  return apiGet<GetTaskResponse>(`/v1/tasks/${taskId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function getStory(storyId: string): Promise<GetStoryResponse> {
  return apiGet<GetStoryResponse>(`/v1/stories/${storyId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function setStateMachine(taskId: string, stateMachine: StateMachine): Promise<UpdateResponse> {
  return apiPost<UpdateResponse>(`/v1/tasks/${taskId}/state-machine`, {
    stateMachine,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

// ============ CLI Handler ============

async function handleDelegate(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const taskId = positional[0];

  if (!taskId) {
    log.error("Task ID is required");
    process.exit(1);
  }

  // Get task
  log.step("📋", `Loading task: ${taskId}`);
  const taskResult = await getTask(taskId);
  if (!taskResult.success || !taskResult.task) {
    log.error(taskResult.error ?? "Task not found");
    process.exit(1);
  }
  const task = taskResult.task;

  // Get story for context
  const storyResult = await getStory(task.storyId);
  if (!storyResult.success || !storyResult.story) {
    log.error(storyResult.error ?? "Story not found");
    process.exit(1);
  }
  const story = storyResult.story;

  // Check story is in execution phase
  if (story.phase !== "execution") {
    log.warning(`Story is in '${story.phase}' phase, not 'execution'`);
    log.info("Consider advancing to execution phase first");
  }

  // Check story has execution mode set
  if (!story.executionMode) {
    log.error("Story does not have execution mode set");
    log.info("Set execution mode first:");
    log.info(`  bun ../orchestrator/scripts/story.ts set-mode ${story.id} supervised`);
    process.exit(1);
  }

  // Check if state machine needs to be set
  if (!task.stateMachine) {
    if (!flags.file && !flags.json) {
      log.error("Task does not have a state machine");
      log.info("Provide one via --file or --json");
      process.exit(1);
    }

    // Load state machine
    let smInput: string;
    if (flags.file) {
      log.step("📄", `Reading state machine from: ${flags.file}`);
      try {
        const file = Bun.file(flags.file);
        smInput = await file.text();
      } catch (e) {
        log.error(`Failed to read file: ${e instanceof Error ? e.message : String(e)}`);
        process.exit(1);
      }
    } else {
      smInput = flags.json;
    }

    // Parse and validate
    const sm = parseStateMachine(smInput);
    if (!sm) {
      log.error("Failed to parse state machine");
      process.exit(1);
    }

    const validation = validateStateMachine(sm);
    if (!validation.valid) {
      log.error("State machine validation failed:");
      for (const err of validation.errors) {
        log.info(`  [${err.code}] ${err.message}`);
      }
      process.exit(1);
    }

    // Set state machine
    log.step("🔧", "Setting state machine...");
    const setResult = await setStateMachine(taskId, sm);
    if (!setResult.success) {
      log.error(setResult.error ?? "Failed to set state machine");
      process.exit(1);
    }

    log.success("State machine set");
  }

  // Output delegation summary
  log.blank();
  log.header("Task Delegated to Editor");
  log.info(`Task: ${task.description}`);
  log.info(`Story: ${task.storyId}`);
  log.info(`Execution Mode: ${story.executionMode}`);

  if (story.grantedPermissions) {
    const perms = Object.entries(story.grantedPermissions)
      .filter(([_, v]) => v)
      .map(([k]) => k);
    log.info(`Permissions: ${perms.join(", ") || "none"}`);
  }

  log.blank();
  log.info("Editor should now execute:");
  log.info(`  bun ../editor/scripts/execute.ts ${taskId}`);

  log.blank();
  log.info("Monitor progress:");
  log.info(`  bun ../orchestrator/scripts/task.ts get ${taskId}`);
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
Architect Delegate CLI

Delegate an approved task to the Editor for execution.

Usage:
  bun delegate.ts <taskId> [options]

Options:
  --file <path>  Set state machine from YAML/JSON file
  --json <json>  Set state machine from JSON string

Prerequisites:
1. Story must be in 'execution' phase
2. Story must have execution mode set
3. Task must have or be given a state machine

Examples:
  # Delegate task with existing state machine
  bun delegate.ts abc123

  # Delegate and set state machine from file
  bun delegate.ts abc123 --file machine.yaml
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleDelegate(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
