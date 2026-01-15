#!/usr/bin/env bun
/**
 * Transition a task to a new state in its state machine.
 */

import { apiGet, apiPost } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import {
  parseStateMachine,
  isTerminalState,
  transition,
  type StateMachine,
} from "../../skills/lib/state-machine";

// ============ Types ============

interface Task {
  id: string;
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

// ============ CLI Handler ============

async function handleTransition(args: string[]): Promise<void> {
  const taskId = args[0];
  const targetState = args[1];
  const reason = args.slice(2).join(" ") || "Manual transition";

  if (!taskId || !targetState) {
    log.error("Task ID and target state are required");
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
    log.error("Task does not have a state machine");
    process.exit(1);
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

  // Validate transition
  const transResult = transition(sm, currentState, targetState);
  if (!transResult.success) {
    log.error(transResult.error ?? "Invalid transition");
    log.info(`Current state: ${currentState}`);
    log.info(`Valid states: ${Object.keys(sm.states).join(", ")}`);
    process.exit(1);
  }

  // Perform transition via API
  log.step("🔄", `Transitioning: ${currentState} → ${targetState}`);
  const result = await transitionState(taskId, targetState, reason);

  if (result.success) {
    log.success(`Transitioned to: ${targetState}`);

    // Check if new state is terminal
    if (isTerminalState(sm, targetState)) {
      if (targetState === "completion") {
        log.success("🎉 Task completed successfully!");
      } else if (targetState === "architect_escalation") {
        log.warning("⚠️ Task escalated to Architect");
      }
    } else {
      // Show next steps
      const nextState = sm.states[targetState];
      log.blank();
      log.info("Next state details:");
      log.info(`  Type: ${nextState?.type}`);
      log.info(`  Description: ${nextState?.description ?? "N/A"}`);
      log.blank();
      log.info("Continue with:");
      log.info(`  bun scripts/execute.ts ${taskId}`);
    }
  } else {
    log.error(result.error ?? "Transition failed");
    process.exit(1);
  }
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Editor Transition CLI

Transition a task to a new state in its state machine.

Usage:
  bun transition.ts <taskId> <targetState> [reason]

Arguments:
  taskId       The task ID to transition
  targetState  The state to transition to
  reason       Optional reason for the transition (default: "Manual transition")

Examples:
  bun transition.ts abc123 step_2 "Step 1 completed successfully"
  bun transition.ts abc123 error_recovery "File not found"
  bun transition.ts abc123 completion "All acceptance criteria met"
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleTransition(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
