#!/usr/bin/env bun
/**
 * Generate and manage test plans for tasks.
 * Helps Architect define what tests are needed for implementations.
 */

import { apiGet, apiPost } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import {
  parseStateMachine,
  validateStateMachine,
  toYaml,
  type StateMachine,
} from "../../skills/lib/state-machine";
import {
  createEmptyTestPlan,
  createTestFileTarget,
  generateTestFilePath,
  validateTestPlan,
  formatTestPlanAsMarkdown,
  testPlanToStates,
  mergeTestStatesIntoStateMachine,
  type TestPlan,
  type TestFileTarget,
} from "../../skills/lib/test-plan";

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

async function setStateMachine(taskId: string, stateMachine: StateMachine): Promise<UpdateTaskResponse> {
  return apiPost<UpdateTaskResponse>(`/v1/tasks/${taskId}/state-machine`, {
    stateMachine,
  }).then((r) => r.data ?? { success: false, error: r.error });
}

// ============ Prompt Generation ============

async function loadTestPlanningPrompt(): Promise<string> {
  const promptPath = `${import.meta.dir}/../prompts/test-planning.md`;
  try {
    const file = Bun.file(promptPath);
    return await file.text();
  } catch {
    return "Test planning prompt not found";
  }
}

function substituteVariables(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.split(`{${key}}`).join(value);
  }
  return result;
}

// ============ CLI Handlers ============

async function handleInit(args: string[]): Promise<void> {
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

  // Check for state machine
  if (!task.stateMachine) {
    log.warning("Task has no state machine yet");
    log.info("Consider generating implementation plan first");
  }

  // Extract implementation files from state machine
  const implementationFiles: string[] = [];
  if (task.stateMachine) {
    const sm = parseStateMachine(task.stateMachine);
    if (sm) {
      for (const state of Object.values(sm.states)) {
        if (state.type === "create_file" && state.filePath) {
          implementationFiles.push(state.filePath);
        }
      }
    }
  }

  // Load prompt template
  const promptTemplate = await loadTestPlanningPrompt();

  // Build implementation summary
  const implSummary = implementationFiles.length > 0
    ? `Files to be created:\n${implementationFiles.map((f) => `- ${f}`).join("\n")}`
    : "No implementation files identified yet";

  // Substitute variables
  const prompt = substituteVariables(promptTemplate, {
    STORY_ID: task.storyId,
    TASK_ID: task.id,
    TASK_DESCRIPTION: task.description,
    IMPLEMENTATION_SUMMARY: implSummary,
  });

  // Output
  log.header("Test Planning Context");
  console.log(prompt);

  log.divider();
  log.info("Copy the prompt above and provide to the Architect LLM.");
  log.blank();
  log.info("After planning, create test states with:");
  log.info(`  bun scripts/test-plan.ts add ${taskId} --file test-plan.json`);
}

async function handleAdd(args: string[]): Promise<void> {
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

  if (!task.stateMachine) {
    log.error("Task has no state machine. Create implementation plan first.");
    process.exit(1);
  }

  // Load test plan
  let testPlanInput: string;
  if (flags.file) {
    log.step("📄", `Reading test plan from: ${flags.file}`);
    try {
      const file = Bun.file(flags.file);
      testPlanInput = await file.text();
    } catch (e) {
      log.error(`Failed to read file: ${e instanceof Error ? e.message : String(e)}`);
      process.exit(1);
    }
  } else if (flags.json) {
    testPlanInput = flags.json;
  } else {
    log.error("Provide test plan via --file <path> or --json <json>");
    process.exit(1);
  }

  // Parse test plan
  let testPlan: TestPlan;
  try {
    testPlan = JSON.parse(testPlanInput) as TestPlan;
  } catch {
    log.error("Failed to parse test plan JSON");
    process.exit(1);
  }

  // Validate test plan
  const validation = validateTestPlan(testPlan);
  if (!validation.valid) {
    log.error("Test plan validation failed:");
    for (const err of validation.errors) {
      log.info(`  ❌ ${err}`);
    }
    process.exit(1);
  }

  if (validation.warnings.length > 0) {
    log.warning("Warnings:");
    for (const warn of validation.warnings) {
      log.info(`  ⚠️ ${warn}`);
    }
  }

  // Check for pending clarifications
  if (testPlan.clarificationsNeeded && testPlan.clarificationsNeeded.length > 0) {
    log.error("Test plan has pending clarifications. Resolve them first:");
    for (const c of testPlan.clarificationsNeeded) {
      log.info(`  ❓ ${c.topic}: ${c.question}`);
    }
    process.exit(1);
  }

  // Parse existing state machine
  const sm = parseStateMachine(task.stateMachine);
  if (!sm) {
    log.error("Failed to parse task state machine");
    process.exit(1);
  }

  // Merge test states
  log.step("🔧", "Merging test states into state machine...");
  const newSm = mergeTestStatesIntoStateMachine(sm, testPlan);

  // Validate new state machine
  const smValidation = validateStateMachine(newSm);
  if (!smValidation.valid) {
    log.error("Merged state machine validation failed:");
    for (const err of smValidation.errors) {
      log.info(`  ❌ [${err.code}] ${err.message}`);
    }
    process.exit(1);
  }

  // Update task
  log.step("💾", "Updating task state machine...");
  const updateResult = await setStateMachine(taskId, newSm);

  if (updateResult.success) {
    log.success("Test states added to state machine");
    log.blank();

    // Show added states
    const testStates = testPlanToStates(testPlan);
    log.header("Added Test States");
    for (const [name, state] of Object.entries(testStates)) {
      if (state.type === "create_test_file") {
        log.step("🧪", `${name}: ${state.filePath}`);
        log.info(`   Tests: ${state.testTargetFile}`);
        log.info(`   Cases: ${state.testCases?.length ?? 0}`);
      } else if (state.type === "run_command") {
        log.step("▶️", `${name}: ${state.command}`);
      }
    }

    log.blank();
    log.info("Next steps:");
    log.info(`  bun scripts/delegate.ts ${taskId}`);
  } else {
    log.error(updateResult.error ?? "Failed to update task");
    process.exit(1);
  }
}

async function handlePreview(args: string[]): Promise<void> {
  const { positional, flags } = parseArgs(args);

  if (!flags.file && !flags.json) {
    log.error("Provide test plan via --file <path> or --json <json>");
    process.exit(1);
  }

  // Load test plan
  let testPlanInput: string;
  if (flags.file) {
    log.step("📄", `Reading test plan from: ${flags.file}`);
    try {
      const file = Bun.file(flags.file);
      testPlanInput = await file.text();
    } catch (e) {
      log.error(`Failed to read file: ${e instanceof Error ? e.message : String(e)}`);
      process.exit(1);
    }
  } else {
    testPlanInput = flags.json;
  }

  // Parse test plan
  let testPlan: TestPlan;
  try {
    testPlan = JSON.parse(testPlanInput) as TestPlan;
  } catch {
    log.error("Failed to parse test plan JSON");
    process.exit(1);
  }

  // Output as markdown
  const markdown = formatTestPlanAsMarkdown(testPlan);
  console.log(markdown);

  // Show validation
  log.divider();
  const validation = validateTestPlan(testPlan);
  if (validation.valid) {
    log.success("Test plan is valid");
  } else {
    log.error("Test plan has errors:");
    for (const err of validation.errors) {
      log.info(`  ❌ ${err}`);
    }
  }

  if (validation.warnings.length > 0) {
    log.warning("Warnings:");
    for (const warn of validation.warnings) {
      log.info(`  ⚠️ ${warn}`);
    }
  }
}

async function handleTemplate(args: string[]): Promise<void> {
  const taskId = args[0] || "task-id";
  const sourceFile = args[1] || "src/example.ts";

  const testPlan: TestPlan = {
    taskId,
    overallStrategy: "Test public API of the module, mock external dependencies",
    targetFiles: [
      {
        sourceFile,
        testFile: generateTestFilePath(sourceFile),
        description: "Unit tests for example module",
        testCases: [
          {
            name: "should handle valid input",
            description: "Returns expected result for normal input",
            inputs: { param: "value" },
            expectedOutput: { success: true },
          },
          {
            name: "should throw on invalid input",
            description: "Throws error when input is null",
            inputs: { param: null },
            expectedError: "Input is required",
            edgeCases: ["null_undefined"],
          },
        ],
        mocksRequired: [
          {
            name: "database",
            type: "module",
            description: "Database connection",
            mockBehavior: "Return mock data, never hit real DB",
          },
        ],
        setupNotes: "Initialize mock database before each test",
        teardownNotes: "Clear mock state after each test",
      },
    ],
    clarificationsNeeded: [
      {
        topic: "Error handling",
        question: "What should happen when the database connection fails?",
        context: "The function calls the database but error behavior is not documented",
        options: ["Throw DatabaseError", "Return null", "Retry 3 times then throw"],
      },
    ],
  };

  console.log(JSON.stringify(testPlan, null, 2));
}

async function handleStates(args: string[]): Promise<void> {
  const { flags } = parseArgs(args);

  if (!flags.file && !flags.json) {
    log.error("Provide test plan via --file <path> or --json <json>");
    process.exit(1);
  }

  // Load test plan
  let testPlanInput: string;
  if (flags.file) {
    try {
      const file = Bun.file(flags.file);
      testPlanInput = await file.text();
    } catch (e) {
      log.error(`Failed to read file: ${e instanceof Error ? e.message : String(e)}`);
      process.exit(1);
    }
  } else {
    testPlanInput = flags.json;
  }

  // Parse test plan
  let testPlan: TestPlan;
  try {
    testPlan = JSON.parse(testPlanInput) as TestPlan;
  } catch {
    log.error("Failed to parse test plan JSON");
    process.exit(1);
  }

  // Generate states
  const states = testPlanToStates(testPlan);

  // Output as YAML-ish format
  console.log("# Test states to add to state machine");
  console.log("");
  for (const [name, state] of Object.entries(states)) {
    console.log(`${name}:`);
    console.log(`  type: ${state.type}`);
    if (state.description) console.log(`  description: "${state.description}"`);
    if (state.filePath) console.log(`  filePath: "${state.filePath}"`);
    if (state.testTargetFile) console.log(`  testTargetFile: "${state.testTargetFile}"`);
    if (state.command) console.log(`  command: "${state.command}"`);
    if (state.testCases && state.testCases.length > 0) {
      console.log(`  testCases:`);
      for (const tc of state.testCases) {
        console.log(`    - name: "${tc.name}"`);
        console.log(`      description: "${tc.description}"`);
      }
    }
    if (state.mocksRequired && state.mocksRequired.length > 0) {
      console.log(`  mocksRequired:`);
      for (const mock of state.mocksRequired) {
        console.log(`    - "${mock}"`);
      }
    }
    if (state.nextState) console.log(`  nextState: ${state.nextState}`);
    if (state.onError) console.log(`  onError: ${state.onError}`);
    console.log("");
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
Test Plan CLI

Generate and manage unit test plans for tasks.

Usage:
  bun test-plan.ts init <taskId>              Generate test planning prompt
  bun test-plan.ts add <taskId> --file <path> Add test states from plan file
  bun test-plan.ts preview --file <path>      Preview test plan as markdown
  bun test-plan.ts template [taskId] [file]   Generate example test plan JSON
  bun test-plan.ts states --file <path>       Generate state machine states from plan

Commands:
  init      Load task context and generate test planning prompt for Architect
  add       Parse test plan JSON and merge into task's state machine
  preview   Display test plan as formatted markdown
  template  Output example test plan structure as JSON
  states    Convert test plan to state machine states (YAML format)

Examples:
  # Start test planning for a task
  bun test-plan.ts init abc123

  # Generate template to fill out
  bun test-plan.ts template abc123 src/services/auth.ts > test-plan.json

  # Preview the test plan
  bun test-plan.ts preview --file test-plan.json

  # Add test states to task
  bun test-plan.ts add abc123 --file test-plan.json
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
    case "init":
      await handleInit(args.slice(1));
      break;
    case "add":
      await handleAdd(args.slice(1));
      break;
    case "preview":
      await handlePreview(args.slice(1));
      break;
    case "template":
      await handleTemplate(args.slice(1));
      break;
    case "states":
      await handleStates(args.slice(1));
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
