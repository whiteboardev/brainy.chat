#!/usr/bin/env bun
/**
 * Task management CLI for the orchestrator.
 * Lists, executes, and manages individual tasks within stories.
 */

import { apiGet, apiPost } from "../../lib/api";
import { log } from "../../lib/logger";
import {
  parseStateMachine,
  validateStateMachine,
  generateYamlTemplate,
  toJson,
  type StateMachine,
} from "../../lib/state-machine";

// ============ Types ============

interface OutputFile {
  path: string;
  action: "create" | "modify" | "delete";
  content: string;
}

interface Task {
  id: string;
  storyId: string;
  planId: string | null;
  sequence: number;
  description: string;
  taskType: string;
  complexity: string;
  assignedModel: string;
  status: string;
  outputFiles: OutputFile[] | null;
  revisionCount: number;
  humanApproved: boolean | null;
  humanFeedback: string | null;
  stateMachine: StateMachine | null;
  currentState: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ListTasksResponse {
  success: boolean;
  tasks?: Task[];
  error?: string;
}

interface GetTaskResponse {
  success: boolean;
  task?: Task;
  error?: string;
}

interface ExecuteNextResponse {
  success: boolean;
  task?: Task;
  allComplete?: boolean;
  error?: string;
}

interface ApproveTaskResponse {
  success: boolean;
  task?: Task;
  error?: string;
}

interface RejectTaskResponse {
  success: boolean;
  error?: string;
}

interface UpdateTaskResponse {
  success: boolean;
  task?: Task;
  error?: string;
}

// ============ API Functions ============

async function listTasks(storyId: string, status?: string): Promise<ListTasksResponse> {
  const params = status ? `?status=${status}` : "";
  return apiGet<ListTasksResponse>(`/v1/stories/${storyId}/tasks${params}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function getTask(taskId: string): Promise<GetTaskResponse> {
  return apiGet<GetTaskResponse>(`/v1/tasks/${taskId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function executeNext(storyId: string): Promise<ExecuteNextResponse> {
  return apiPost<ExecuteNextResponse>(`/v1/stories/${storyId}/tasks/next`, {}).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function approveTask(taskId: string): Promise<ApproveTaskResponse> {
  return apiPost<ApproveTaskResponse>(`/v1/tasks/${taskId}/approve`, {}).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function rejectTask(taskId: string, feedback: string): Promise<RejectTaskResponse> {
  return apiPost<RejectTaskResponse>(`/v1/tasks/${taskId}/reject`, { feedback }).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function updateStateMachine(
  taskId: string,
  stateMachine: StateMachine
): Promise<UpdateTaskResponse> {
  return apiPost<UpdateTaskResponse>(`/v1/tasks/${taskId}/state-machine`, {
    stateMachine,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

async function transitionState(
  taskId: string,
  targetState: string,
  reason: string
): Promise<UpdateTaskResponse> {
  return apiPost<UpdateTaskResponse>(`/v1/tasks/${taskId}/transition`, {
    targetState,
    reason,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

// ============ CLI Handlers ============

async function handleList(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const storyId = positional[0];

  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  const result = await listTasks(storyId, flags.status);

  if (result.success && result.tasks) {
    log.header(`Tasks for story: ${storyId}`);

    if (result.tasks.length === 0) {
      log.info("No tasks found");
    } else {
      for (const task of result.tasks) {
        const stateInfo = task.currentState ? ` | State: ${task.currentState}` : "";
        log.step(
          `${task.sequence}.`,
          `[${task.status}] ${task.description.slice(0, 50)}...${stateInfo}`
        );
        log.info(`   ID: ${task.id} | Model: ${task.assignedModel} | Type: ${task.taskType}`);
      }
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Failed to list tasks");
    process.exit(1);
  }
}

async function handleGet(args: string[]): Promise<void> {
  const taskId = args[0];
  if (!taskId) {
    log.error("Task ID is required");
    process.exit(1);
  }

  const result = await getTask(taskId);

  if (result.success && result.task) {
    const task = result.task;
    log.header(`Task: ${task.id}`);
    log.info(`Story: ${task.storyId}`);
    log.info(`Sequence: ${task.sequence}`);
    log.info(`Description: ${task.description}`);
    log.info(`Type: ${task.taskType}`);
    log.info(`Complexity: ${task.complexity}`);
    log.info(`Model: ${task.assignedModel}`);
    log.info(`Status: ${task.status}`);
    log.info(`Revisions: ${task.revisionCount}`);

    if (task.currentState) {
      log.blank();
      log.header("State Machine");
      log.info(`Current State: ${task.currentState}`);
      if (task.stateMachine) {
        log.info(`States: ${Object.keys(task.stateMachine.states).join(", ")}`);
      }
    }

    if (task.outputFiles && task.outputFiles.length > 0) {
      log.blank();
      log.header("Output Files");
      for (const file of task.outputFiles) {
        log.step(file.action === "create" ? "+" : file.action === "delete" ? "-" : "~", file.path);
      }
    }

    if (task.humanFeedback) {
      log.blank();
      log.header("Feedback");
      log.info(task.humanFeedback);
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Task not found");
    process.exit(1);
  }
}

async function handleExecuteNext(args: string[]): Promise<void> {
  const storyId = args[0];
  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  log.step("⚡", `Executing next task for story: ${storyId}`);
  const result = await executeNext(storyId);

  if (result.allComplete) {
    log.success("All tasks complete!");
    return;
  }

  if (result.success && result.task) {
    log.success(`Task executed: ${result.task.id}`);
    log.info(`Status: ${result.task.status}`);

    if (result.task.outputFiles && result.task.outputFiles.length > 0) {
      log.blank();
      log.header("Generated Files");
      for (const file of result.task.outputFiles) {
        log.step(file.action === "create" ? "+" : file.action === "delete" ? "-" : "~", file.path);
      }
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Failed to execute task");
    process.exit(1);
  }
}

async function handleApprove(args: string[]): Promise<void> {
  const taskId = args[0];
  if (!taskId) {
    log.error("Task ID is required");
    process.exit(1);
  }

  log.step("✅", `Approving task: ${taskId}`);
  const result = await approveTask(taskId);

  if (result.success) {
    log.success("Task approved");
  } else {
    log.error(result.error ?? "Failed to approve task");
    process.exit(1);
  }
}

async function handleReject(args: string[]): Promise<void> {
  const taskId = args[0];
  const feedback = args.slice(1).join(" ");

  if (!taskId) {
    log.error("Task ID is required");
    process.exit(1);
  }
  if (!feedback) {
    log.error("Feedback is required when rejecting a task");
    process.exit(1);
  }

  log.step("❌", `Rejecting task: ${taskId}`);
  const result = await rejectTask(taskId, feedback);

  if (result.success) {
    log.success("Task rejected and queued for revision");
  } else {
    log.error(result.error ?? "Failed to reject task");
    process.exit(1);
  }
}

async function handleSetMachine(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);
  const taskId = positional[0];

  if (!taskId) {
    log.error("Task ID is required");
    process.exit(1);
  }

  // Read state machine from file or stdin
  let machineInput: string;
  if (flags.file) {
    const file = Bun.file(flags.file);
    machineInput = await file.text();
  } else if (flags.json) {
    machineInput = flags.json;
  } else {
    log.error("Provide state machine via --file <path> or --json <json>");
    process.exit(1);
  }

  const sm = parseStateMachine(machineInput);
  if (!sm) {
    log.error("Failed to parse state machine");
    process.exit(1);
  }

  // Validate
  const validation = validateStateMachine(sm);
  if (!validation.valid) {
    log.error("State machine validation failed:");
    for (const err of validation.errors) {
      log.info(`  [${err.code}] ${err.message}`);
    }
    process.exit(1);
  }

  if (validation.warnings.length > 0) {
    log.warning("Warnings:");
    for (const warn of validation.warnings) {
      log.info(`  ${warn}`);
    }
  }

  log.step("🔧", `Setting state machine for task: ${taskId}`);
  const result = await updateStateMachine(taskId, sm);

  if (result.success) {
    log.success("State machine set");
    log.info(`Initial state: ${sm.initialState}`);
    log.info(`States: ${Object.keys(sm.states).join(", ")}`);
  } else {
    log.error(result.error ?? "Failed to set state machine");
    process.exit(1);
  }
}

async function handleTransition(args: string[]): Promise<void> {
  const taskId = args[0];
  const targetState = args[1];
  const reason = args.slice(2).join(" ") || "Manual transition";

  if (!taskId || !targetState) {
    log.error("Task ID and target state are required");
    process.exit(1);
  }

  log.step("🔄", `Transitioning task ${taskId} to state: ${targetState}`);
  const result = await transitionState(taskId, targetState, reason);

  if (result.success && result.task) {
    log.success(`Transitioned to: ${result.task.currentState}`);
  } else {
    log.error(result.error ?? "Failed to transition state");
    process.exit(1);
  }
}

async function handleTemplate(args: string[]): Promise<void> {
  const taskId = args[0] || "task-id";
  const template = generateYamlTemplate(taskId);
  console.log(template);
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
Task Management CLI

Usage:
  bun task.ts list <storyId> [--status STATUS]    List tasks for a story
  bun task.ts get <taskId>                        Get task details
  bun task.ts execute-next <storyId>              Execute next pending task
  bun task.ts approve <taskId>                    Approve task output
  bun task.ts reject <taskId> <feedback>          Reject task with feedback
  bun task.ts set-machine <taskId> --file <path>  Set state machine from file
  bun task.ts set-machine <taskId> --json <json>  Set state machine from JSON
  bun task.ts transition <taskId> <state> [reason] Transition to state
  bun task.ts template [taskId]                   Generate state machine template

Status values:
  pending, executing, review, approved, rejected, revision, escalated

Examples:
  bun task.ts list abc123
  bun task.ts list abc123 --status pending
  bun task.ts get def456
  bun task.ts execute-next abc123
  bun task.ts approve def456
  bun task.ts reject def456 "Need to handle null case"
  bun task.ts set-machine def456 --file machine.yaml
  bun task.ts transition def456 step_2 "Step 1 complete"
  bun task.ts template my-task-id > machine.yaml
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
    case "list":
      await handleList(args.slice(1));
      break;
    case "get":
      await handleGet(args.slice(1));
      break;
    case "execute-next":
      await handleExecuteNext(args.slice(1));
      break;
    case "approve":
      await handleApprove(args.slice(1));
      break;
    case "reject":
      await handleReject(args.slice(1));
      break;
    case "set-machine":
      await handleSetMachine(args.slice(1));
      break;
    case "transition":
      await handleTransition(args.slice(1));
      break;
    case "template":
      await handleTemplate(args.slice(1));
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
