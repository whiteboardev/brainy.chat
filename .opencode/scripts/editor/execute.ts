#!/usr/bin/env bun
/**
 * Execute a task within its state machine bounds.
 * This is the main entry point for Editor operations.
 */

import { apiGet, apiPost } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import {
  parseStateMachine,
  validateStateMachine,
  isTerminalState,
  getNextState,
  getErrorState,
  type StateMachine,
  type StateMachineState,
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

interface TransitionResponse {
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

async function getStory(storyId: string): Promise<GetStoryResponse> {
  return apiGet<GetStoryResponse>(`/v1/stories/${storyId}`).then(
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

// ============ Execution Logic ============

function formatStateDetails(state: StateMachineState): string {
  const lines: string[] = [];

  switch (state.type) {
    case "create_file":
      lines.push(`File to create: ${state.filePath}`);
      if (state.contentDescription) {
        lines.push(`Content requirements:`);
        lines.push(state.contentDescription);
      }
      break;
    case "modify_file":
      lines.push(`File to modify: ${state.filePath}`);
      if (state.modificationDescription) {
        lines.push(`Modification requirements:`);
        lines.push(state.modificationDescription);
      }
      break;
    case "delete_file":
      lines.push(`File to delete: ${state.filePath}`);
      break;
    case "run_command":
      lines.push(`Command: ${state.command}`);
      break;
    case "error_recovery":
      lines.push(`Recovery options:`);
      lines.push(`- Retry previous operation with fixes`);
      lines.push(`- Escalate to Architect if unrecoverable`);
      break;
    case "architect_escalation":
      lines.push(`Reason: ${state.reason ?? "Editor needs Architect guidance"}`);
      break;
    case "completion":
      lines.push(`Verify all acceptance criteria before confirming completion`);
      break;
  }

  return lines.join("\n");
}

function generateExecutionPrompt(
  task: Task,
  story: Story,
  sm: StateMachine,
  currentState: string
): string {
  const state = sm.states[currentState];
  if (!state) {
    return `ERROR: State '${currentState}' not found in state machine`;
  }

  const permissions = story.grantedPermissions ?? {};
  const permissionsList = Object.entries(permissions)
    .filter(([_, v]) => v)
    .map(([k]) => `- ${k}`)
    .join("\n") || "- None";

  const acceptanceCriteria = sm.acceptanceCriteria.map((c, i) => `${i + 1}. ${c}`).join("\n");

  // Build the prompt from template
  let prompt = `# Editor Execution

## Task
**ID**: ${task.id}
**Description**: ${task.description}
**Story**: ${story.id}
**Execution Mode**: ${story.executionMode ?? "supervised"}

## Granted Permissions
${permissionsList}

## State Machine Overview
- Task: ${sm.taskId}
- Description: ${sm.description}
- Model Tier: ${sm.modelTier}
- States: ${Object.keys(sm.states).join(", ")}

## Current State: \`${currentState}\`
**Type**: ${state.type}
**Description**: ${state.description ?? "No description"}

### Details
${formatStateDetails(state)}

### Transitions
- On Success: ${state.nextState ?? "(terminal)"}
- On Error: ${state.onError ?? "error_recovery"}

## Acceptance Criteria
${acceptanceCriteria || "None specified"}

## Instructions

Execute the current state operation. Report your result in this format:

\`\`\`
## Result

### Operation
Type: ${state.type}
Target: ${state.filePath ?? state.command ?? "N/A"}

### Output
[Your generated content, command output, or error description]

### Status
SUCCESS | ERROR

### Next State
[State to transition to]

### Reason
[Why this transition]
\`\`\`
`;

  return prompt;
}

// ============ CLI Handler ============

async function handleExecute(args: string[]): Promise<void> {
  const taskId = args[0];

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

  // Check task has state machine
  if (!task.stateMachine) {
    log.error("Task does not have a state machine. Architect must set one first.");
    process.exit(1);
  }

  // Parse and validate state machine
  const sm = parseStateMachine(task.stateMachine);
  if (!sm) {
    log.error("Failed to parse task state machine");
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

  // Get current state
  const currentState = task.currentState ?? sm.initialState;

  // Check if already terminal
  if (isTerminalState(sm, currentState)) {
    log.warning(`Task is already in terminal state: ${currentState}`);
    if (currentState === "completion") {
      log.success("Task completed successfully");
    } else {
      log.info("Task was escalated to Architect");
    }
    return;
  }

  // Get story for permissions
  const storyResult = await getStory(task.storyId);
  if (!storyResult.success || !storyResult.story) {
    log.error(storyResult.error ?? "Story not found");
    process.exit(1);
  }
  const story = storyResult.story;

  // Generate execution prompt
  log.header("Execution Context");
  const prompt = generateExecutionPrompt(task, story, sm, currentState);
  console.log(prompt);

  log.divider();
  log.info("Copy the prompt above and provide it to the Editor LLM.");
  log.info("After execution, use the transition command to move to the next state.");
  log.blank();
  log.info("Next steps:");
  log.tree([
    `On success: bun scripts/transition.ts ${taskId} ${getNextState(sm, currentState) ?? "completion"} "State completed successfully"`,
    `On error: bun scripts/transition.ts ${taskId} ${getErrorState(sm, currentState)} "Error description"`,
    `To escalate: bun scripts/escalate.ts ${taskId} "Reason for escalation"`,
  ]);
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Editor Execute CLI

Generates an execution prompt for the Editor LLM based on the current state.

Usage:
  bun execute.ts <taskId>

This command:
1. Loads the task and its state machine
2. Validates the state machine
3. Generates an execution prompt for the current state
4. Outputs the prompt for the Editor LLM to execute

After the Editor completes the operation, use transition.ts or escalate.ts
to move to the next state.

Examples:
  bun execute.ts abc123
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleExecute(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
