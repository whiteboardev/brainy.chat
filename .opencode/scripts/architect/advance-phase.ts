#!/usr/bin/env bun
/**
 * Advance a story to the next workflow phase.
 * Validates transition and updates story.
 */

import { apiGet, apiPost } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";

// ============ Types ============

interface Story {
  id: string;
  prompt: string;
  phase: string | null;
  status: string;
}

interface GetStoryResponse {
  success: boolean;
  story?: Story;
  error?: string;
}

interface UpdateResponse {
  success: boolean;
  story?: Story;
  message?: string;
  error?: string;
}

// ============ Constants ============

const PHASES = [
  "ideation",
  "planning",
  "ticketing",
  "implementation",
  "permission_gate",
  "execution",
];

const PHASE_DESCRIPTIONS: Record<string, string> = {
  ideation: "Define goals and requirements with the user",
  planning: "Explore codebase and design implementation approach",
  ticketing: "Break work into discrete, executable tasks",
  implementation: "Create state machines for each task",
  permission_gate: "Get user approval for operations and permissions",
  execution: "Delegate tasks to Editor and monitor progress",
};

// ============ API Functions ============

async function getStory(storyId: string): Promise<GetStoryResponse> {
  return apiGet<GetStoryResponse>(`/v1/stories/${storyId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function setPhase(storyId: string, phase: string): Promise<UpdateResponse> {
  return apiPost<UpdateResponse>(`/v1/stories/${storyId}/phase`, { phase }).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

// ============ CLI Handler ============

async function handleAdvancePhase(args: string[]): Promise<void> {
  const storyId = args[0];
  const targetPhase = args[1];

  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  if (!targetPhase) {
    log.error("Target phase is required");
    log.info(`Valid phases: ${PHASES.join(", ")}`);
    process.exit(1);
  }

  if (!PHASES.includes(targetPhase)) {
    log.error(`Invalid phase: ${targetPhase}`);
    log.info(`Valid phases: ${PHASES.join(", ")}`);
    process.exit(1);
  }

  // Get story
  log.step("📋", `Loading story: ${storyId}`);
  const storyResult = await getStory(storyId);
  if (!storyResult.success || !storyResult.story) {
    log.error(storyResult.error ?? "Story not found");
    process.exit(1);
  }
  const story = storyResult.story;

  const currentPhase = story.phase ?? "ideation";
  const currentIndex = PHASES.indexOf(currentPhase);
  const targetIndex = PHASES.indexOf(targetPhase);

  // Log current state
  log.info(`Current phase: ${currentPhase}`);
  log.info(`Target phase: ${targetPhase}`);

  // Validate transition
  if (targetIndex < currentIndex) {
    log.warning("Going backwards in phases. This is allowed but unusual.");
  }

  if (targetIndex === currentIndex) {
    log.warning("Already in this phase");
    return;
  }

  if (targetIndex > currentIndex + 1) {
    log.warning(`Skipping phases. Consider going through each phase:`);
    for (let i = currentIndex + 1; i < targetIndex; i++) {
      log.info(`  - ${PHASES[i]}: ${PHASE_DESCRIPTIONS[PHASES[i]]}`);
    }
  }

  // Perform transition
  log.step("🔄", `Advancing to: ${targetPhase}`);
  const result = await setPhase(storyId, targetPhase);

  if (result.success) {
    log.success(`Phase advanced to: ${targetPhase}`);
    log.blank();
    log.header("Next Steps");
    log.info(PHASE_DESCRIPTIONS[targetPhase]);
    log.blank();
    log.info("Continue with:");
    log.info(`  bun scripts/session.ts ${storyId}`);
  } else {
    log.error(result.error ?? "Failed to advance phase");
    process.exit(1);
  }
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Architect Advance Phase CLI

Move a story to the next workflow phase.

Usage:
  bun advance-phase.ts <storyId> <phase>

Phases (in order):
${PHASES.map((p, i) => `  ${i + 1}. ${p.padEnd(18)} - ${PHASE_DESCRIPTIONS[p]}`).join("\n")}

Examples:
  bun advance-phase.ts abc123 planning
  bun advance-phase.ts abc123 execution
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleAdvancePhase(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
