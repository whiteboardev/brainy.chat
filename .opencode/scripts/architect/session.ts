#!/usr/bin/env bun
/**
 * Start or resume an Architect session for a story.
 * Loads context and generates the appropriate phase prompt.
 */

import { apiGet, PROJECT_ID } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";

// ============ Types ============

interface Story {
  id: string;
  projectId: string;
  prompt: string;
  complexity: string;
  status: string;
  phase: string | null;
  executionMode: string | null;
  grantedPermissions: Record<string, boolean> | null;
  createdAt: string;
}

interface Task {
  id: string;
  description: string;
  status: string;
  currentState: string | null;
}

interface GetStoryResponse {
  success: boolean;
  story?: Story;
  tasks?: Task[];
  error?: string;
}

interface Memory {
  id: string;
  content: string;
  type: string;
  createdAt: string;
  similarity?: number;
}

interface GetMemoriesResponse {
  success: boolean;
  memories?: Memory[];
  error?: string;
}

// ============ API Functions ============

async function getStory(storyId: string): Promise<GetStoryResponse> {
  return apiGet<GetStoryResponse>(`/v1/stories/${storyId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

async function getMemories(projectId: string, query: string, limit = 10): Promise<GetMemoriesResponse> {
  const params = query ? `?query=${encodeURIComponent(query)}&limit=${limit}` : `?limit=${limit}`;
  return apiGet<GetMemoriesResponse>(`/v1/projects/${projectId}/memories${params}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

// ============ Prompt Loading ============

async function loadPrompt(phase: string): Promise<string> {
  const promptPath = `${import.meta.dir}/../prompts/${phase}.md`;
  try {
    const file = Bun.file(promptPath);
    return await file.text();
  } catch {
    return `No prompt template found for phase: ${phase}`;
  }
}

function substituteVariables(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    // Use split/join instead of replaceAll for compatibility
    result = result.split(`{${key}}`).join(value);
  }
  return result;
}

// ============ Session Logic ============

async function handleSession(args: string[]): Promise<void> {
  const storyId = args[0];

  if (!storyId) {
    log.error("Story ID is required");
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

  // Determine phase
  const phase = story.phase ?? "ideation";

  log.step("🎯", `Current phase: ${phase}`);

  // Load system prompt
  const systemPrompt = await loadPrompt("system");

  // Load phase prompt
  const phasePrompt = await loadPrompt(phase);

  // Get relevant memories
  log.step("🧠", "Loading relevant memories...");
  const memoriesResult = await getMemories(story.projectId, story.prompt, 5);
  const memories = memoriesResult.memories ?? [];

  // Build context
  const tasksSummary = storyResult.tasks?.length
    ? storyResult.tasks.map((t) => `- [${t.status}] ${t.description}`).join("\n")
    : "No tasks yet";

  const memoriesSummary = memories.length
    ? memories.map((m) => `- [${m.type}] ${m.content.slice(0, 100)}...`).join("\n")
    : "No relevant memories";

  // Substitute variables
  const vars: Record<string, string> = {
    STORY_ID: story.id,
    STORY_DESCRIPTION: story.prompt,
    PHASE: phase,
    COMPLEXITY: story.complexity,
    STATUS: story.status,
    EXECUTION_MODE: story.executionMode ?? "not set",
    TASKS_SUMMARY: tasksSummary,
    MEMORIES_SUMMARY: memoriesSummary,
    // Phase-specific variables will be empty if not applicable
    IDEATION_SUMMARY: "",
    PLANNING_SUMMARY: "",
    TICKETING_SUMMARY: "",
    IMPLEMENTATION_SUMMARY: "",
  };

  const finalSystemPrompt = substituteVariables(systemPrompt, vars);
  const finalPhasePrompt = substituteVariables(phasePrompt, vars);

  // Output session context
  log.header("Architect Session");
  console.log(`
## Story Context

**ID**: ${story.id}
**Description**: ${story.prompt}
**Complexity**: ${story.complexity}
**Status**: ${story.status}
**Phase**: ${phase}
**Execution Mode**: ${story.executionMode ?? "not set"}

## Tasks
${tasksSummary}

## Relevant Memories
${memoriesSummary}

---

## System Prompt

${finalSystemPrompt}

---

## Phase Prompt: ${phase}

${finalPhasePrompt}
`);

  log.divider();
  log.info("Copy the prompts above and provide to the Architect LLM.");
  log.blank();
  log.info("Phase navigation:");
  log.tree([
    `Current: ${phase}`,
    `Advance: bun scripts/advance-phase.ts ${storyId} <next-phase>`,
    `Delegate: bun scripts/delegate.ts ${storyId} <task-id>`,
    `Review: bun scripts/review.ts ${storyId}`,
  ]);
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Architect Session CLI

Start or resume an Architect session for a story.

Usage:
  bun session.ts <storyId>

This command:
1. Loads the story and its context
2. Determines the current phase
3. Loads system and phase prompts
4. Retrieves relevant memories
5. Outputs a complete context for the Architect LLM

Phases:
  ideation        - Define goals and requirements
  planning        - Explore codebase and design approach
  ticketing       - Break work into tasks
  implementation  - Create state machines
  permission_gate - Get user approval for operations
  execution       - Delegate to Editor

Examples:
  bun session.ts abc123
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleSession(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
