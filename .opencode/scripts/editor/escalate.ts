#!/usr/bin/env bun
/**
 * Escalate a task to the Architect.
 * Used when the Editor encounters an issue that requires Architect guidance.
 */

import { apiGet, apiPost } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import { parseStateMachine, isTerminalState, type StateMachine } from "../../skills/lib/state-machine";

// ============ Types ============

interface Task {
  id: string;
  storyId: string;
  description: string;
  status: string;
  stateMachine: StateMachine | null;
  currentState: string | null;
}

interface GetTaskResponse {
  success: boolean;
  task?: Task;
  error?: string;
}

interface TransitionResponse {
  success: boolean;
  task?: Task;
  message?: string;
  error?: string;
}

interface UpdateTaskResponse {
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

async function transitionState(
  taskId: string,
  targetState: string,
  reason: string
): Promise<TransitionResponse> {
  return apiPost<TransitionResponse>(`/v1/tasks/${taskId}/transition`, {
    targetState,
    reason,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

async function rejectTask(taskId: string, feedback: string): Promise<UpdateTaskResponse> {
  return apiPost<UpdateTaskResponse>(`/v1/tasks/${taskId}/reject`, {
    feedback,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

// ============ CLI Handler ============

async function handleEscalate(args: string[]): Promise<void> {
  const taskId = args[0];
  const reason = args.slice(1).join(" ");

  if (!taskId) {
    log.error("Task ID is required");
    process.exit(1);
  }

  if (!reason) {
    log.error("Escalation reason is required");
    log.info("Provide a clear description of why escalation is needed");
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

  // Check task has state machine
  if (!task.stateMachine) {
    // No state machine - just reject with feedback
    log.step("⚠️", "Task has no state machine, using simple rejection");
    const rejectResult = await rejectTask(taskId, `ESCALATION: ${reason}`);
    if (rejectResult.success) {
      log.success("Task escalated (rejected with feedback)");
      log.info("Architect should review the feedback and update the task");
    } else {
      log.error(rejectResult.error ?? "Escalation failed");
      process.exit(1);
    }
    return;
  }

  // Parse state machine
  const sm = parseStateMachine(task.stateMachine);
  if (!sm) {
    log.error("Failed to parse task state machine");
    process.exit(1);
  }

  const currentState = task.currentState ?? sm.initialState;

  // Check if already terminal
  if (isTerminalState(sm, currentState)) {
    log.warning(`Task is already in terminal state: ${currentState}`);
    return;
  }

  // Verify architect_escalation state exists
  if (!sm.states["architect_escalation"]) {
    log.error("State machine is missing required 'architect_escalation' state");
    // Fall back to reject
    const rejectResult = await rejectTask(taskId, `ESCALATION: ${reason}`);
    if (rejectResult.success) {
      log.success("Task escalated via rejection");
    } else {
      log.error(rejectResult.error ?? "Escalation failed");
      process.exit(1);
    }
    return;
  }

  // Transition to architect_escalation
  log.step("🚨", `Escalating from: ${currentState}`);
  log.info(`Reason: ${reason}`);

  const result = await transitionState(taskId, "architect_escalation", `ESCALATION: ${reason}`);

  if (result.success) {
    log.success("Task escalated to Architect");
    log.blank();
    log.header("Escalation Summary");
    log.info(`Task: ${task.description}`);
    log.info(`Previous State: ${currentState}`);
    log.info(`Reason: ${reason}`);
    log.blank();
    log.info("The Architect should:");
    log.tree([
      "Review the escalation reason",
      "Update the state machine if needed",
      "Create a new state machine revision",
      "Re-assign the task to Editor",
    ]);
  } else {
    log.error(result.error ?? "Escalation failed");
    process.exit(1);
  }
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Editor Escalate CLI

Escalate a task to the Architect when the Editor encounters an issue.

Usage:
  bun escalate.ts <taskId> <reason>

Arguments:
  taskId  The task ID to escalate
  reason  Clear description of why escalation is needed

When to Escalate:
  - Requirements are ambiguous or contradictory
  - Need to make an architectural decision
  - Existing code doesn't match expectations
  - Unrecoverable error occurred
  - Scope creep discovered
  - Unsure if implementation is correct
  - Missing or incompatible dependencies
  - Security concerns identified
  - Acceptance criteria seem wrong

Examples:
  bun escalate.ts abc123 "Cannot find required import - module path unclear"
  bun escalate.ts abc123 "Design decision needed: should this be async or sync?"
  bun escalate.ts abc123 "File structure doesn't match what state machine expected"
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleEscalate(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
