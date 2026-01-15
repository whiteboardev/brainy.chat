#!/usr/bin/env bun
/**
 * State Machine utilities for Architect/Editor agent system.
 * Provides parsing, validation, and execution helpers.
 *
 * State machines define Editor's allowed operations with mandatory fallback states.
 */

// ============ Types ============

export type StateType =
  | "create_file"
  | "modify_file"
  | "delete_file"
  | "create_test_file"
  | "run_command"
  | "error_recovery"
  | "architect_escalation"
  | "completion";

export interface StateMachineState {
  type: StateType;
  description?: string;
  // File operation details
  filePath?: string;
  contentDescription?: string;
  modificationDescription?: string;
  // Test file details (for create_test_file)
  testTargetFile?: string;
  testCases?: TestCaseSpec[];
  mocksRequired?: string[];
  // Command details (only if permissions granted)
  command?: string;
  // Transition control
  nextState?: string;
  onError?: string;
  // Escalation details
  reason?: string;
  // Terminal flag
  terminal?: boolean;
}

// ============ Test Case Specification ============

export interface TestCaseSpec {
  name: string;
  description: string;
  inputs?: Record<string, unknown>;
  expectedOutput?: unknown;
  expectedError?: string;
  edgeCases?: string[];
}

export interface StateMachine {
  taskId: string;
  description: string;
  modelTier: "opus" | "sonnet" | "haiku";
  initialState: string;
  states: Record<string, StateMachineState>;
  acceptanceCriteria: string[];
}

export interface ValidationError {
  code: string;
  message: string;
  path?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

export interface TransitionResult {
  success: boolean;
  fromState: string;
  toState: string;
  error?: string;
}

// Required states that must exist in every state machine
const REQUIRED_STATES = ["error_recovery", "architect_escalation", "completion"];

// ============ Simple YAML Parser ============

/**
 * Lightweight YAML parser for state machine definitions.
 * Handles the specific structure we need without external dependencies.
 * NOTE: This is NOT a full YAML parser - only handles our state machine format.
 */
function parseSimpleYaml(yaml: string): Record<string, unknown> | null {
  try {
    const result: Record<string, unknown> = {};
    const lines = yaml.split("\n");
    const stack: Array<{ indent: number; obj: Record<string, unknown>; key?: string }> = [
      { indent: -1, obj: result },
    ];
    let currentArray: string[] | null = null;
    let arrayKey: string | null = null;

    for (const rawLine of lines) {
      // Skip comments and empty lines
      if (rawLine.trim().startsWith("#") || rawLine.trim() === "") continue;

      const indent = rawLine.search(/\S/);
      const line = rawLine.trim();

      // Handle array items
      if (line.startsWith("- ")) {
        const value = line.slice(2).trim().replace(/^["']|["']$/g, "");
        if (currentArray && arrayKey) {
          currentArray.push(value);
        }
        continue;
      }

      // Close arrays when indent changes
      if (currentArray && arrayKey) {
        const parent = stack[stack.length - 1];
        parent.obj[arrayKey] = currentArray;
        currentArray = null;
        arrayKey = null;
      }

      // Pop stack for outdented lines
      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
        stack.pop();
      }

      // Parse key: value
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) continue;

      const key = line.slice(0, colonIdx).trim();
      const rawValue = line.slice(colonIdx + 1).trim();

      // Empty value means nested object or array starts
      if (rawValue === "") {
        const newObj: Record<string, unknown> = {};
        stack[stack.length - 1].obj[key] = newObj;
        stack.push({ indent, obj: newObj, key });
        continue;
      }

      // Check if this starts an array (peek next line)
      const lineIdx = lines.indexOf(rawLine);
      if (lineIdx < lines.length - 1) {
        const nextLine = lines[lineIdx + 1];
        if (nextLine && nextLine.trim().startsWith("- ")) {
          currentArray = [];
          arrayKey = key;
          continue;
        }
      }

      // Parse value
      let value: string | number | boolean = rawValue;

      // Remove quotes
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      // Parse booleans
      else if (value === "true") value = true;
      else if (value === "false") value = false;
      // Parse numbers
      else if (!isNaN(Number(value)) && value !== "") value = Number(value);

      stack[stack.length - 1].obj[key] = value;
    }

    // Handle trailing array
    if (currentArray && arrayKey) {
      stack[stack.length - 1].obj[arrayKey] = currentArray;
    }

    return result;
  } catch {
    return null;
  }
}

// ============ Parser ============

/**
 * Parse YAML state machine definition into structured object.
 * Handles both raw YAML string and pre-parsed objects.
 */
export function parseStateMachine(input: string | object): StateMachine | null {
  try {
    let parsed: Record<string, unknown> | null;

    if (typeof input === "string") {
      // Try JSON first (more reliable)
      try {
        parsed = JSON.parse(input) as Record<string, unknown>;
      } catch {
        // Fall back to simple YAML parser
        parsed = parseSimpleYaml(input);
      }
    } else {
      parsed = input as Record<string, unknown>;
    }

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    return {
      taskId: String(parsed.taskId ?? ""),
      description: String(parsed.description ?? ""),
      modelTier: (parsed.modelTier as StateMachine["modelTier"]) ?? "sonnet",
      initialState: String(parsed.initialState ?? ""),
      states: (parsed.states as Record<string, StateMachineState>) ?? {},
      acceptanceCriteria: Array.isArray(parsed.acceptanceCriteria)
        ? parsed.acceptanceCriteria.map(String)
        : [],
    };
  } catch {
    return null;
  }
}

// ============ Validator ============

/**
 * Validate state machine structure and transitions.
 * Ensures required fallback states exist and all transitions are valid.
 */
export function validateStateMachine(sm: StateMachine): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: string[] = [];

  // Check required fields
  if (!sm.taskId) {
    errors.push({ code: "MISSING_TASK_ID", message: "taskId is required" });
  }
  if (!sm.description) {
    errors.push({ code: "MISSING_DESCRIPTION", message: "description is required" });
  }
  if (!sm.initialState) {
    errors.push({ code: "MISSING_INITIAL_STATE", message: "initialState is required" });
  }

  const stateNames = Object.keys(sm.states);

  // Check required fallback states
  for (const required of REQUIRED_STATES) {
    if (!sm.states[required]) {
      errors.push({
        code: "MISSING_REQUIRED_STATE",
        message: `Required state '${required}' is missing`,
        path: `states.${required}`,
      });
    }
  }

  // Check initial state exists
  if (sm.initialState && !sm.states[sm.initialState]) {
    errors.push({
      code: "INVALID_INITIAL_STATE",
      message: `Initial state '${sm.initialState}' does not exist`,
    });
  }

  // Validate each state
  for (const [name, state] of Object.entries(sm.states)) {
    // Check state type
    const validTypes: StateType[] = [
      "create_file",
      "modify_file",
      "delete_file",
      "create_test_file",
      "run_command",
      "error_recovery",
      "architect_escalation",
      "completion",
    ];
    if (!validTypes.includes(state.type)) {
      errors.push({
        code: "INVALID_STATE_TYPE",
        message: `State '${name}' has invalid type '${state.type}'`,
        path: `states.${name}.type`,
      });
    }

    // Validate file operations have paths
    if (["create_file", "modify_file", "delete_file"].includes(state.type)) {
      if (!state.filePath) {
        errors.push({
          code: "MISSING_FILE_PATH",
          message: `File operation state '${name}' requires filePath`,
          path: `states.${name}.filePath`,
        });
      }
    }

    // Validate test file operations
    if (state.type === "create_test_file") {
      if (!state.filePath) {
        errors.push({
          code: "MISSING_FILE_PATH",
          message: `Test file state '${name}' requires filePath`,
          path: `states.${name}.filePath`,
        });
      }
      if (!state.testTargetFile) {
        errors.push({
          code: "MISSING_TEST_TARGET",
          message: `Test file state '${name}' requires testTargetFile`,
          path: `states.${name}.testTargetFile`,
        });
      }
      if (!state.testCases || state.testCases.length === 0) {
        warnings.push(`Test file state '${name}' has no test cases defined`);
      }
    }

    // Validate nextState references
    if (state.nextState && !stateNames.includes(state.nextState)) {
      errors.push({
        code: "INVALID_TRANSITION",
        message: `State '${name}' references non-existent nextState '${state.nextState}'`,
        path: `states.${name}.nextState`,
      });
    }

    // Validate onError references
    if (state.onError && !stateNames.includes(state.onError)) {
      errors.push({
        code: "INVALID_ERROR_TRANSITION",
        message: `State '${name}' references non-existent onError state '${state.onError}'`,
        path: `states.${name}.onError`,
      });
    }

    // Terminal states should not have nextState
    if (state.terminal && state.nextState) {
      warnings.push(`State '${name}' is terminal but has nextState defined`);
    }

    // Non-terminal states should have nextState or be escalation
    if (
      !state.terminal &&
      !state.nextState &&
      state.type !== "architect_escalation" &&
      state.type !== "completion"
    ) {
      warnings.push(`State '${name}' is non-terminal but has no nextState`);
    }
  }

  // Check for unreachable states
  const reachable = new Set<string>();
  const queue = [sm.initialState];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (reachable.has(current)) continue;
    reachable.add(current);

    const state = sm.states[current];
    if (state?.nextState) queue.push(state.nextState);
    if (state?.onError) queue.push(state.onError);
  }

  for (const name of stateNames) {
    if (!reachable.has(name) && !REQUIRED_STATES.includes(name)) {
      warnings.push(`State '${name}' is unreachable from initial state`);
    }
  }

  // Check acceptance criteria
  if (sm.acceptanceCriteria.length === 0) {
    warnings.push("No acceptance criteria defined");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// ============ State Helpers ============

/**
 * Get the next valid state after current state.
 * Returns null if current state is terminal or has no next.
 */
export function getNextState(sm: StateMachine, currentState: string): string | null {
  const state = sm.states[currentState];
  if (!state) return null;
  if (state.terminal) return null;
  return state.nextState ?? null;
}

/**
 * Get the error recovery state for current state.
 * Falls back to global error_recovery if not specified.
 */
export function getErrorState(sm: StateMachine, currentState: string): string {
  const state = sm.states[currentState];
  return state?.onError ?? "error_recovery";
}

/**
 * Check if current state is terminal (completion or escalation).
 */
export function isTerminalState(sm: StateMachine, stateName: string): boolean {
  const state = sm.states[stateName];
  if (!state) return false;
  return (
    state.terminal === true ||
    state.type === "completion" ||
    state.type === "architect_escalation"
  );
}

/**
 * Get all file operations from the state machine.
 * Useful for permission checking and preview.
 */
export function getFileOperations(
  sm: StateMachine
): Array<{ state: string; type: StateType; filePath: string }> {
  const ops: Array<{ state: string; type: StateType; filePath: string }> = [];

  for (const [name, state] of Object.entries(sm.states)) {
    if (["create_file", "modify_file", "delete_file", "create_test_file"].includes(state.type) && state.filePath) {
      ops.push({
        state: name,
        type: state.type,
        filePath: state.filePath,
      });
    }
  }

  return ops;
}

/**
 * Get all test file operations from the state machine.
 * Returns detailed test specifications.
 */
export function getTestFileOperations(
  sm: StateMachine
): Array<{ state: string; filePath: string; testTargetFile: string; testCases: TestCaseSpec[] }> {
  const ops: Array<{ state: string; filePath: string; testTargetFile: string; testCases: TestCaseSpec[] }> = [];

  for (const [name, state] of Object.entries(sm.states)) {
    if (state.type === "create_test_file" && state.filePath && state.testTargetFile) {
      ops.push({
        state: name,
        filePath: state.filePath,
        testTargetFile: state.testTargetFile,
        testCases: state.testCases ?? [],
      });
    }
  }

  return ops;
}

/**
 * Get all commands from the state machine.
 * Useful for permission checking.
 */
export function getCommands(sm: StateMachine): Array<{ state: string; command: string }> {
  const cmds: Array<{ state: string; command: string }> = [];

  for (const [name, state] of Object.entries(sm.states)) {
    if (state.type === "run_command" && state.command) {
      cmds.push({
        state: name,
        command: state.command,
      });
    }
  }

  return cmds;
}

// ============ Transition Logic ============

/**
 * Attempt to transition from current state to next state.
 * Returns success status and transition details.
 */
export function transition(
  sm: StateMachine,
  currentState: string,
  targetState?: string
): TransitionResult {
  const current = sm.states[currentState];

  if (!current) {
    return {
      success: false,
      fromState: currentState,
      toState: "",
      error: `Current state '${currentState}' does not exist`,
    };
  }

  // If terminal, cannot transition
  if (isTerminalState(sm, currentState)) {
    return {
      success: false,
      fromState: currentState,
      toState: "",
      error: `Cannot transition from terminal state '${currentState}'`,
    };
  }

  // Determine target
  const next = targetState ?? current.nextState;

  if (!next) {
    return {
      success: false,
      fromState: currentState,
      toState: "",
      error: `No next state defined for '${currentState}'`,
    };
  }

  // Validate target exists
  if (!sm.states[next]) {
    return {
      success: false,
      fromState: currentState,
      toState: next,
      error: `Target state '${next}' does not exist`,
    };
  }

  return {
    success: true,
    fromState: currentState,
    toState: next,
  };
}

/**
 * Transition to error recovery state.
 * Used when Editor encounters an error.
 */
export function transitionToError(sm: StateMachine, currentState: string): TransitionResult {
  const errorState = getErrorState(sm, currentState);
  return transition(sm, currentState, errorState);
}

/**
 * Transition to architect escalation state.
 * Used when Editor needs human/architect intervention.
 */
export function transitionToEscalation(sm: StateMachine, currentState: string): TransitionResult {
  return transition(sm, currentState, "architect_escalation");
}

// ============ State Machine Builder ============

/**
 * Create a minimal valid state machine with required fallback states.
 * Useful as a starting template.
 */
export function createMinimalStateMachine(taskId: string, description: string): StateMachine {
  return {
    taskId,
    description,
    modelTier: "sonnet",
    initialState: "start",
    states: {
      start: {
        type: "create_file",
        description: "Initial state - define your operation",
        filePath: "",
        nextState: "completion",
        onError: "error_recovery",
      },
      error_recovery: {
        type: "error_recovery",
        description: "Handle errors, attempt recovery or escalate",
        nextState: "architect_escalation",
      },
      architect_escalation: {
        type: "architect_escalation",
        description: "Return control to Architect for guidance",
        reason: "Editor encountered issue requiring human/architect decision",
        terminal: true,
      },
      completion: {
        type: "completion",
        description: "Task completed successfully",
        terminal: true,
      },
    },
    acceptanceCriteria: [],
  };
}

// ============ YAML Template ============

/**
 * Generate YAML template for state machine definition.
 * Includes comments explaining each field.
 */
export function generateYamlTemplate(taskId: string): string {
  return `# State Machine Definition for Task: ${taskId}
# 
# Required states: error_recovery, architect_escalation, completion
# All non-terminal states should have nextState and onError defined

taskId: "${taskId}"
description: "Brief description of what this task accomplishes"
modelTier: sonnet  # opus | sonnet | haiku

initialState: step_1

states:
  step_1:
    type: create_file  # create_file | modify_file | delete_file | run_command
    description: "What this step does"
    filePath: "path/to/file.ts"
    contentDescription: "What content to create"
    nextState: step_2
    onError: error_recovery

  step_2:
    type: modify_file
    description: "Modify existing file"
    filePath: "path/to/existing.ts"
    modificationDescription: "What changes to make"
    nextState: completion
    onError: error_recovery

  # REQUIRED: Error recovery state
  error_recovery:
    type: error_recovery
    description: "Attempt to recover from error or escalate"
    nextState: architect_escalation

  # REQUIRED: Architect escalation (terminal)
  architect_escalation:
    type: architect_escalation
    description: "Return control to Architect"
    reason: "Editor needs guidance"
    terminal: true

  # REQUIRED: Completion state (terminal)
  completion:
    type: completion
    description: "Task completed successfully"
    terminal: true

acceptanceCriteria:
  - "File created at specified path"
  - "Content matches requirements"
  - "No TypeScript errors"
`;
}

// ============ Serialization ============

/**
 * Serialize state machine to JSON string.
 */
export function toJson(sm: StateMachine): string {
  return JSON.stringify(sm, null, 2);
}

/**
 * Serialize state machine to YAML string.
 */
export function toYaml(sm: StateMachine): string {
  const lines: string[] = [];
  lines.push(`taskId: "${sm.taskId}"`);
  lines.push(`description: "${sm.description}"`);
  lines.push(`modelTier: ${sm.modelTier}`);
  lines.push(`initialState: ${sm.initialState}`);
  lines.push("");
  lines.push("states:");

  for (const [name, state] of Object.entries(sm.states)) {
    lines.push(`  ${name}:`);
    lines.push(`    type: ${state.type}`);
    if (state.description) lines.push(`    description: "${state.description}"`);
    if (state.filePath) lines.push(`    filePath: "${state.filePath}"`);
    if (state.contentDescription) lines.push(`    contentDescription: "${state.contentDescription}"`);
    if (state.modificationDescription)
      lines.push(`    modificationDescription: "${state.modificationDescription}"`);
    // Test file specific fields
    if (state.testTargetFile) lines.push(`    testTargetFile: "${state.testTargetFile}"`);
    if (state.testCases && state.testCases.length > 0) {
      lines.push(`    testCases:`);
      for (const tc of state.testCases) {
        lines.push(`      - name: "${tc.name}"`);
        lines.push(`        description: "${tc.description}"`);
        if (tc.inputs) lines.push(`        inputs: ${JSON.stringify(tc.inputs)}`);
        if (tc.expectedOutput !== undefined) lines.push(`        expectedOutput: ${JSON.stringify(tc.expectedOutput)}`);
        if (tc.expectedError) lines.push(`        expectedError: "${tc.expectedError}"`);
        if (tc.edgeCases && tc.edgeCases.length > 0) {
          lines.push(`        edgeCases:`);
          for (const ec of tc.edgeCases) {
            lines.push(`          - "${ec}"`);
          }
        }
      }
    }
    if (state.mocksRequired && state.mocksRequired.length > 0) {
      lines.push(`    mocksRequired:`);
      for (const mock of state.mocksRequired) {
        lines.push(`      - "${mock}"`);
      }
    }
    if (state.command) lines.push(`    command: "${state.command}"`);
    if (state.reason) lines.push(`    reason: "${state.reason}"`);
    if (state.nextState) lines.push(`    nextState: ${state.nextState}`);
    if (state.onError) lines.push(`    onError: ${state.onError}`);
    if (state.terminal) lines.push(`    terminal: true`);
  }

  lines.push("");
  lines.push("acceptanceCriteria:");
  for (const criteria of sm.acceptanceCriteria) {
    lines.push(`  - "${criteria}"`);
  }

  return lines.join("\n");
}
