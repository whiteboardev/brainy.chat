#!/usr/bin/env bun
/**
 * Test Plan utilities for Architect/Editor agent system.
 * Provides types and helpers for unit test planning.
 *
 * The Architect defines WHAT to test, the Editor writes the actual test code.
 */

import type { TestCaseSpec, StateMachine, StateMachineState } from "./state-machine";

// Re-export TestCaseSpec for convenience
export type { TestCaseSpec };

// ============ Test Plan Types ============

/**
 * A complete test plan for a task.
 * Pairs with the implementation state machine.
 */
export interface TestPlan {
  taskId: string;
  targetFiles: TestFileTarget[];
  overallStrategy: string;
  clarificationsNeeded?: ClarificationRequest[];
}

/**
 * Test target for a single source file.
 */
export interface TestFileTarget {
  sourceFile: string;
  testFile: string;
  description: string;
  testCases: TestCaseSpec[];
  mocksRequired: MockSpec[];
  setupNotes?: string;
  teardownNotes?: string;
}

/**
 * Specification for a mock dependency.
 */
export interface MockSpec {
  name: string;
  type: "function" | "class" | "module" | "external";
  description: string;
  mockBehavior: string;
}

/**
 * When Architect needs clarification from user.
 */
export interface ClarificationRequest {
  topic: string;
  question: string;
  context: string;
  options?: string[];
}

// ============ Test Case Categories ============

export const TestCategory = {
  HAPPY_PATH: "happy_path",
  ERROR_HANDLING: "error_handling",
  EDGE_CASE: "edge_case",
  BOUNDARY: "boundary",
  NULL_UNDEFINED: "null_undefined",
  ASYNC_BEHAVIOR: "async_behavior",
  STATE_MUTATION: "state_mutation",
} as const;

export type TestCategory = (typeof TestCategory)[keyof typeof TestCategory];

// ============ Helper Functions ============

/**
 * Generate a test file path from a source file path.
 * Follows common conventions: src/foo.ts -> src/foo.test.ts
 */
export function generateTestFilePath(sourceFile: string): string {
  // Handle .ts and .tsx extensions
  const extMatch = sourceFile.match(/\.(ts|tsx)$/);
  if (extMatch) {
    return sourceFile.replace(/\.(ts|tsx)$/, `.test.${extMatch[1]}`);
  }
  // Default to .test.ts
  return `${sourceFile}.test.ts`;
}

/**
 * Create an empty test plan structure.
 */
export function createEmptyTestPlan(taskId: string): TestPlan {
  return {
    taskId,
    targetFiles: [],
    overallStrategy: "",
  };
}

/**
 * Create a test file target structure.
 */
export function createTestFileTarget(
  sourceFile: string,
  description: string
): TestFileTarget {
  return {
    sourceFile,
    testFile: generateTestFilePath(sourceFile),
    description,
    testCases: [],
    mocksRequired: [],
  };
}

/**
 * Create a test case specification.
 */
export function createTestCase(
  name: string,
  description: string,
  category: TestCategory = TestCategory.HAPPY_PATH
): TestCaseSpec {
  return {
    name,
    description,
    edgeCases: category !== TestCategory.HAPPY_PATH ? [category] : [],
  };
}

/**
 * Create a clarification request.
 */
export function createClarification(
  topic: string,
  question: string,
  context: string
): ClarificationRequest {
  return {
    topic,
    question,
    context,
  };
}

// ============ State Machine Integration ============

/**
 * Convert a test plan to state machine states.
 * Each test file becomes a create_test_file state.
 */
export function testPlanToStates(
  testPlan: TestPlan
): Record<string, StateMachineState> {
  const states: Record<string, StateMachineState> = {};

  testPlan.targetFiles.forEach((target, index) => {
    const stateName = `create_test_${index + 1}`;
    const nextState = index < testPlan.targetFiles.length - 1
      ? `create_test_${index + 2}`
      : "run_tests";

    states[stateName] = {
      type: "create_test_file",
      description: target.description,
      filePath: target.testFile,
      testTargetFile: target.sourceFile,
      testCases: target.testCases,
      mocksRequired: target.mocksRequired.map((m) => m.name),
      nextState,
      onError: "error_recovery",
    };
  });

  // Add run_tests state if there are test files
  if (testPlan.targetFiles.length > 0) {
    states["run_tests"] = {
      type: "run_command",
      description: "Run the unit tests to verify implementation",
      command: "bun test",
      nextState: "completion",
      onError: "error_recovery",
    };
  }

  return states;
}

/**
 * Merge test states into an existing state machine.
 * Inserts test states before completion.
 */
export function mergeTestStatesIntoStateMachine(
  sm: StateMachine,
  testPlan: TestPlan
): StateMachine {
  const testStates = testPlanToStates(testPlan);

  if (Object.keys(testStates).length === 0) {
    return sm;
  }

  // Find the last non-terminal state
  let lastNonTerminal: string | null = null;
  for (const [name, state] of Object.entries(sm.states)) {
    if (state.nextState === "completion" && !state.terminal) {
      lastNonTerminal = name;
    }
  }

  // Clone the state machine
  const newSm: StateMachine = {
    ...sm,
    states: { ...sm.states },
    acceptanceCriteria: [...sm.acceptanceCriteria],
  };

  // Add test states
  for (const [name, state] of Object.entries(testStates)) {
    newSm.states[name] = state;
  }

  // Redirect last implementation state to first test state
  if (lastNonTerminal) {
    newSm.states[lastNonTerminal] = {
      ...newSm.states[lastNonTerminal],
      nextState: "create_test_1",
    };
  }

  // Add test-related acceptance criteria
  newSm.acceptanceCriteria.push("All unit tests pass");
  newSm.acceptanceCriteria.push("Test coverage meets requirements");

  return newSm;
}

// ============ Validation ============

/**
 * Validate a test plan structure.
 */
export function validateTestPlan(plan: TestPlan): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!plan.taskId) {
    errors.push("Test plan missing taskId");
  }

  if (!plan.overallStrategy) {
    warnings.push("Test plan has no overall strategy defined");
  }

  if (plan.targetFiles.length === 0) {
    warnings.push("Test plan has no target files");
  }

  for (const target of plan.targetFiles) {
    if (!target.sourceFile) {
      errors.push("Test target missing sourceFile");
    }
    if (!target.testFile) {
      errors.push("Test target missing testFile");
    }
    if (target.testCases.length === 0) {
      warnings.push(`Test target '${target.sourceFile}' has no test cases`);
    }

    for (const tc of target.testCases) {
      if (!tc.name) {
        errors.push("Test case missing name");
      }
      if (!tc.description) {
        warnings.push(`Test case '${tc.name}' has no description`);
      }
    }
  }

  // Check for clarifications
  if (plan.clarificationsNeeded && plan.clarificationsNeeded.length > 0) {
    warnings.push(`Test plan has ${plan.clarificationsNeeded.length} pending clarification(s)`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// ============ Formatting ============

/**
 * Format test plan as markdown for review.
 */
export function formatTestPlanAsMarkdown(plan: TestPlan): string {
  const lines: string[] = [];

  lines.push(`# Test Plan: ${plan.taskId}`);
  lines.push("");
  lines.push(`## Strategy`);
  lines.push(plan.overallStrategy || "_No strategy defined_");
  lines.push("");

  // Clarifications needed
  if (plan.clarificationsNeeded && plan.clarificationsNeeded.length > 0) {
    lines.push(`## ⚠️ Clarifications Needed`);
    lines.push("");
    for (const c of plan.clarificationsNeeded) {
      lines.push(`### ${c.topic}`);
      lines.push(`**Question:** ${c.question}`);
      lines.push(`**Context:** ${c.context}`);
      if (c.options && c.options.length > 0) {
        lines.push(`**Options:**`);
        for (const opt of c.options) {
          lines.push(`- ${opt}`);
        }
      }
      lines.push("");
    }
  }

  // Test files
  lines.push(`## Test Files`);
  lines.push("");

  for (const target of plan.targetFiles) {
    lines.push(`### ${target.testFile}`);
    lines.push(`**Tests:** \`${target.sourceFile}\``);
    lines.push(`**Description:** ${target.description}`);
    lines.push("");

    if (target.mocksRequired.length > 0) {
      lines.push(`**Mocks Required:**`);
      for (const mock of target.mocksRequired) {
        lines.push(`- \`${mock.name}\` (${mock.type}): ${mock.description}`);
      }
      lines.push("");
    }

    lines.push(`**Test Cases:**`);
    lines.push("");
    lines.push(`| Name | Description | Expected |`);
    lines.push(`|------|-------------|----------|`);
    for (const tc of target.testCases) {
      const expected = tc.expectedError
        ? `Error: ${tc.expectedError}`
        : tc.expectedOutput !== undefined
          ? JSON.stringify(tc.expectedOutput)
          : "_See description_";
      lines.push(`| ${tc.name} | ${tc.description} | ${expected} |`);
    }
    lines.push("");

    if (target.setupNotes) {
      lines.push(`**Setup:** ${target.setupNotes}`);
    }
    if (target.teardownNotes) {
      lines.push(`**Teardown:** ${target.teardownNotes}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

/**
 * Format test plan as JSON for storage.
 */
export function formatTestPlanAsJson(plan: TestPlan): string {
  return JSON.stringify(plan, null, 2);
}
