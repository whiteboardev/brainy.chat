#!/usr/bin/env bun
/**
 * Validate a state machine before execution.
 * Can validate from file or from an existing task.
 */

import { apiGet } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import {
  parseStateMachine,
  validateStateMachine,
  getFileOperations,
  getCommands,
  toYaml,
} from "../../skills/lib/state-machine";

// ============ Types ============

interface Task {
  id: string;
  description: string;
  stateMachine: object | null;
  currentState: string | null;
}

interface GetTaskResponse {
  success: boolean;
  task?: Task;
  error?: string;
}

// ============ API Functions ============

async function getTask(taskId: string): Promise<GetTaskResponse> {
  return apiGet<GetTaskResponse>(`/v1/tasks/${taskId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

// ============ CLI Handler ============

async function handleValidate(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const input = positional[0];
  const verbose = flags.verbose === "true" || flags.v === "true";

  if (!input) {
    log.error("Task ID or file path is required");
    process.exit(1);
  }

  let smInput: string | object;

  // Determine if input is a file or task ID
  if (input.endsWith(".yaml") || input.endsWith(".yml") || input.endsWith(".json")) {
    // Read from file
    log.step("📄", `Reading state machine from file: ${input}`);
    try {
      const file = Bun.file(input);
      smInput = await file.text();
    } catch (e) {
      log.error(`Failed to read file: ${e instanceof Error ? e.message : String(e)}`);
      process.exit(1);
    }
  } else {
    // Fetch from task
    log.step("📋", `Fetching state machine from task: ${input}`);
    const taskResult = await getTask(input);
    if (!taskResult.success || !taskResult.task) {
      log.error(taskResult.error ?? "Task not found");
      process.exit(1);
    }
    if (!taskResult.task.stateMachine) {
      log.error("Task does not have a state machine");
      process.exit(1);
    }
    smInput = taskResult.task.stateMachine;
  }

  // Parse state machine
  const sm = parseStateMachine(smInput);
  if (!sm) {
    log.error("Failed to parse state machine");
    process.exit(1);
  }

  // Validate
  log.header("Validation Results");
  const result = validateStateMachine(sm);

  if (result.valid) {
    log.success("State machine is valid");
  } else {
    log.error("State machine has errors");
  }

  // Show errors
  if (result.errors.length > 0) {
    log.blank();
    log.header("Errors");
    for (const err of result.errors) {
      log.step("❌", `[${err.code}] ${err.message}`);
      if (err.path) {
        log.info(`   at: ${err.path}`);
      }
    }
  }

  // Show warnings
  if (result.warnings.length > 0) {
    log.blank();
    log.header("Warnings");
    for (const warn of result.warnings) {
      log.step("⚠️", warn);
    }
  }

  // Show summary if valid
  if (result.valid || verbose) {
    log.blank();
    log.header("State Machine Summary");
    log.info(`Task ID: ${sm.taskId}`);
    log.info(`Description: ${sm.description}`);
    log.info(`Model Tier: ${sm.modelTier}`);
    log.info(`Initial State: ${sm.initialState}`);
    log.info(`Total States: ${Object.keys(sm.states).length}`);

    log.blank();
    log.header("States");
    for (const [name, state] of Object.entries(sm.states)) {
      const isTerminal = state.terminal || state.type === "completion" || state.type === "architect_escalation";
      const marker = isTerminal ? "🏁" : "➡️";
      log.step(marker, `${name} (${state.type})`);
      if (state.nextState) {
        log.info(`   → ${state.nextState}`);
      }
      if (state.onError && state.onError !== "error_recovery") {
        log.info(`   ⚠ ${state.onError}`);
      }
    }

    // Show file operations
    const fileOps = getFileOperations(sm);
    if (fileOps.length > 0) {
      log.blank();
      log.header("File Operations");
      for (const op of fileOps) {
        const icon = op.type === "create_file" ? "+" : op.type === "delete_file" ? "-" : "~";
        log.step(icon, `[${op.state}] ${op.filePath}`);
      }
    }

    // Show commands
    const commands = getCommands(sm);
    if (commands.length > 0) {
      log.blank();
      log.header("Commands (require permission)");
      for (const cmd of commands) {
        log.step("$", `[${cmd.state}] ${cmd.command}`);
      }
    }

    // Show acceptance criteria
    if (sm.acceptanceCriteria.length > 0) {
      log.blank();
      log.header("Acceptance Criteria");
      for (let i = 0; i < sm.acceptanceCriteria.length; i++) {
        log.step(`${i + 1}.`, sm.acceptanceCriteria[i]);
      }
    }
  }

  // Output YAML if requested
  if (flags.yaml === "true") {
    log.blank();
    log.header("YAML Output");
    console.log(toYaml(sm));
  }

  // Exit with error if invalid
  if (!result.valid) {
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
    } else if (arg.startsWith("-")) {
      const flagName = arg.slice(1);
      flags[flagName] = "true";
      i++;
    } else {
      positional.push(arg);
      i++;
    }
  }

  return { positional, flags };
}

function printUsage(): void {
  console.log(`
State Machine Validator

Validates a state machine from a file or existing task.

Usage:
  bun validate.ts <taskId|filepath> [options]

Arguments:
  taskId    Validate state machine from an existing task
  filepath  Validate state machine from a YAML/JSON file

Options:
  --verbose, -v  Show detailed summary even if valid
  --yaml         Output the parsed state machine as YAML

Validation Checks:
  - Required fields (taskId, description, initialState, states)
  - Required states (error_recovery, architect_escalation, completion)
  - Valid state types
  - File paths for file operations
  - Reachable states from initial state
  - Valid transition references

Examples:
  bun validate.ts abc123
  bun validate.ts machine.yaml
  bun validate.ts machine.yaml --verbose
  bun validate.ts abc123 --yaml
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleValidate(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
