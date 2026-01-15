#!/usr/bin/env bun
/**
 * Plan management CLI for the orchestrator.
 * Generates, approves, and rejects implementation plans.
 */

import { apiGet, apiPost } from "../../lib/api";
import { log } from "../../lib/logger";

// ============ Types ============

interface PlanTask {
  description: string;
  taskType: string;
  complexity: string;
  assignedModel: string;
  contextQuery?: string;
}

interface Plan {
  id: string;
  storyId: string;
  revision: number;
  status: string;
  architecture: {
    overview: string;
    components: string[];
    dependencies: string[];
    patterns: string[];
  };
  tasks: PlanTask[];
  estimatedTokens: number;
  plannerModel: string;
  plannerTokensUsed: number | null;
  createdAt: string;
}

interface GeneratePlanResponse {
  success: boolean;
  plan?: Plan;
  error?: string;
}

interface GetPlanResponse {
  success: boolean;
  plan?: Plan;
  error?: string;
}

interface ApprovePlanResponse {
  success: boolean;
  tasks?: Array<{ id: string; description: string; sequence: number }>;
  error?: string;
}

interface RejectPlanResponse {
  success: boolean;
  error?: string;
}

// ============ API Functions ============

async function generatePlan(storyId: string): Promise<GeneratePlanResponse> {
  return apiPost<GeneratePlanResponse>(`/v1/stories/${storyId}/plan`, {}).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function getPlan(storyId: string): Promise<GetPlanResponse> {
  return apiGet<GetPlanResponse>(`/v1/stories/${storyId}/plan`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function approvePlan(planId: string): Promise<ApprovePlanResponse> {
  return apiPost<ApprovePlanResponse>(`/v1/plans/${planId}/approve`, {}).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function rejectPlan(planId: string, feedback: string): Promise<RejectPlanResponse> {
  return apiPost<RejectPlanResponse>(`/v1/plans/${planId}/reject`, { feedback }).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

// ============ CLI Handlers ============

async function handleGenerate(args: string[]): Promise<void> {
  const storyId = args[0];
  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  log.step("🧠", `Generating plan for story: ${storyId}`);
  log.info("This may take a moment (using Opus/Sonnet for planning)...");

  const result = await generatePlan(storyId);

  if (result.success && result.plan) {
    log.success(`Plan generated: ${result.plan.id}`);
    log.blank();

    log.header("Architecture");
    log.info(`Overview: ${result.plan.architecture.overview}`);
    if (result.plan.architecture.components.length > 0) {
      log.info("Components:");
      log.tree(result.plan.architecture.components);
    }
    if (result.plan.architecture.patterns.length > 0) {
      log.info("Patterns:");
      log.tree(result.plan.architecture.patterns);
    }

    log.blank();
    log.header(`Tasks (${result.plan.tasks.length})`);
    for (let i = 0; i < result.plan.tasks.length; i++) {
      const task = result.plan.tasks[i];
      log.step(`${i + 1}.`, `[${task.complexity}] ${task.description}`);
      log.info(`   Type: ${task.taskType} | Model: ${task.assignedModel}`);
    }

    log.blank();
    log.info(`Estimated tokens: ${result.plan.estimatedTokens}`);
    log.info(`Planner model: ${result.plan.plannerModel}`);
    log.info(`Tokens used: ${result.plan.plannerTokensUsed ?? "N/A"}`);

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Failed to generate plan");
    process.exit(1);
  }
}

async function handleGet(args: string[]): Promise<void> {
  const storyId = args[0];
  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  const result = await getPlan(storyId);

  if (result.success && result.plan) {
    log.header(`Plan: ${result.plan.id}`);
    log.info(`Story: ${result.plan.storyId}`);
    log.info(`Revision: ${result.plan.revision}`);
    log.info(`Status: ${result.plan.status}`);

    log.blank();
    log.header("Architecture");
    log.info(`Overview: ${result.plan.architecture.overview}`);

    log.blank();
    log.header(`Tasks (${result.plan.tasks.length})`);
    for (let i = 0; i < result.plan.tasks.length; i++) {
      const task = result.plan.tasks[i];
      log.step(`${i + 1}.`, `[${task.complexity}] ${task.description}`);
      log.info(`   Type: ${task.taskType} | Model: ${task.assignedModel}`);
    }

    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Plan not found");
    process.exit(1);
  }
}

async function handleApprove(args: string[]): Promise<void> {
  const planId = args[0];
  if (!planId) {
    log.error("Plan ID is required");
    process.exit(1);
  }

  log.step("✅", `Approving plan: ${planId}`);
  const result = await approvePlan(planId);

  if (result.success && result.tasks) {
    log.success(`Plan approved! ${result.tasks.length} tasks created.`);
    log.blank();
    log.header("Created Tasks");
    for (const task of result.tasks) {
      log.step(`${task.sequence}.`, `${task.id.slice(0, 8)}... ${task.description.slice(0, 50)}...`);
    }
    log.blank();
    log.json(result);
  } else {
    log.error(result.error ?? "Failed to approve plan");
    process.exit(1);
  }
}

async function handleReject(args: string[]): Promise<void> {
  const planId = args[0];
  const feedback = args.slice(1).join(" ");

  if (!planId) {
    log.error("Plan ID is required");
    process.exit(1);
  }
  if (!feedback) {
    log.error("Feedback is required when rejecting a plan");
    process.exit(1);
  }

  log.step("❌", `Rejecting plan: ${planId}`);
  log.info(`Feedback: ${feedback}`);

  const result = await rejectPlan(planId, feedback);

  if (result.success) {
    log.success("Plan rejected. Generate a new plan with the feedback incorporated.");
  } else {
    log.error(result.error ?? "Failed to reject plan");
    process.exit(1);
  }
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Plan Management CLI

Usage:
  bun plan.ts generate <storyId>           Generate a plan for a story
  bun plan.ts get <storyId>                Get current plan for a story
  bun plan.ts approve <planId>             Approve plan and create tasks
  bun plan.ts reject <planId> <feedback>   Reject plan with feedback

Examples:
  bun plan.ts generate abc123
  bun plan.ts get abc123
  bun plan.ts approve def456
  bun plan.ts reject def456 "Missing error handling for edge cases"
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
    case "generate":
      await handleGenerate(args.slice(1));
      break;
    case "get":
      await handleGet(args.slice(1));
      break;
    case "approve":
      await handleApprove(args.slice(1));
      break;
    case "reject":
      await handleReject(args.slice(1));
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
