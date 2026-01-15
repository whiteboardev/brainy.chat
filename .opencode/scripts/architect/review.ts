#!/usr/bin/env bun
/**
 * Review Editor's escalations and task status.
 * Shows tasks that need Architect attention.
 */

import { apiGet } from "../../skills/lib/api";
import { log } from "../../skills/lib/logger";
import { parseStateMachine, type StateMachine } from "../../skills/lib/state-machine";

// ============ Types ============

interface Task {
  id: string;
  description: string;
  status: string;
  stateMachine: StateMachine | null;
  currentState: string | null;
  humanFeedback: string | null;
  revisionCount: number;
}

interface Story {
  id: string;
  prompt: string;
  phase: string | null;
  status: string;
}

interface GetStoryResponse {
  success: boolean;
  story?: Story;
  tasks?: Task[];
  error?: string;
}

// ============ API Functions ============

async function getStory(storyId: string): Promise<GetStoryResponse> {
  return apiGet<GetStoryResponse>(`/v1/stories/${storyId}`).then(
    (r) => r.data ?? { success: false, error: r.error }
  );
}

// ============ CLI Handler ============

async function handleReview(args: string[]): Promise<void> {
  const storyId = args[0];

  if (!storyId) {
    log.error("Story ID is required");
    process.exit(1);
  }

  // Get story with tasks
  log.step("📋", `Loading story: ${storyId}`);
  const storyResult = await getStory(storyId);
  if (!storyResult.success || !storyResult.story) {
    log.error(storyResult.error ?? "Story not found");
    process.exit(1);
  }
  const story = storyResult.story;
  const tasks = storyResult.tasks ?? [];

  // Categorize tasks
  const escalated = tasks.filter((t) => t.currentState === "architect_escalation" || t.status === "escalated");
  const rejected = tasks.filter((t) => t.status === "rejected");
  const revision = tasks.filter((t) => t.status === "revision");
  const pending = tasks.filter((t) => t.status === "pending");
  const executing = tasks.filter((t) => t.status === "executing");
  const review = tasks.filter((t) => t.status === "review");
  const approved = tasks.filter((t) => t.status === "approved");

  // Output review summary
  log.header("Architect Review");
  log.info(`Story: ${story.prompt.slice(0, 50)}...`);
  log.info(`Phase: ${story.phase ?? "ideation"}`);
  log.info(`Status: ${story.status}`);

  log.blank();
  log.header("Task Overview");
  log.progress("Pending", pending.length, tasks.length);
  log.progress("Executing", executing.length, tasks.length);
  log.progress("Review", review.length, tasks.length);
  log.progress("Approved", approved.length, tasks.length);
  log.progress("Escalated", escalated.length, tasks.length);
  log.progress("Rejected", rejected.length, tasks.length);
  log.progress("Revision", revision.length, tasks.length);

  // Show items needing attention
  const needsAttention = [...escalated, ...rejected, ...revision];

  if (needsAttention.length > 0) {
    log.blank();
    log.header("⚠️ Needs Architect Attention");

    for (const task of needsAttention) {
      log.blank();
      log.step("📌", `Task: ${task.id.slice(0, 8)}...`);
      log.info(`   Description: ${task.description}`);
      log.info(`   Status: ${task.status}`);

      if (task.currentState) {
        log.info(`   Current State: ${task.currentState}`);
      }

      if (task.humanFeedback) {
        log.info(`   Feedback: ${task.humanFeedback}`);
      }

      if (task.revisionCount > 0) {
        log.info(`   Revisions: ${task.revisionCount}`);
      }

      // Show state machine context if escalated
      if (task.currentState === "architect_escalation" && task.stateMachine) {
        const sm = parseStateMachine(task.stateMachine);
        if (sm) {
          const escState = sm.states["architect_escalation"];
          if (escState?.reason) {
            log.info(`   Escalation Reason: ${escState.reason}`);
          }
        }
      }

      log.info("");
      log.info(`   Actions:`);
      log.tree([
        `View: bun ../orchestrator/scripts/task.ts get ${task.id}`,
        `Modify machine: bun ../orchestrator/scripts/task.ts set-machine ${task.id} --file updated.yaml`,
        `Re-delegate: bun scripts/delegate.ts ${task.id}`,
      ]);
    }
  } else {
    log.blank();
    log.success("No tasks need immediate attention");
  }

  // Show tasks awaiting approval (in review status)
  if (review.length > 0) {
    log.blank();
    log.header("📝 Awaiting Approval");

    for (const task of review) {
      log.step("•", `${task.id.slice(0, 8)}... - ${task.description.slice(0, 40)}...`);
    }

    log.blank();
    log.info("To approve/reject:");
    log.info(`  bun ../orchestrator/scripts/task.ts approve <taskId>`);
    log.info(`  bun ../orchestrator/scripts/task.ts reject <taskId> "feedback"`);
  }

  // Show next steps based on state
  log.blank();
  log.header("Next Steps");

  if (escalated.length > 0) {
    log.info("1. Review escalated tasks and update their state machines");
    log.info("2. Re-delegate tasks to Editor");
  } else if (review.length > 0) {
    log.info("1. Review task outputs awaiting approval");
    log.info("2. Approve or reject with feedback");
  } else if (executing.length > 0) {
    log.info("1. Wait for Editor to complete executing tasks");
    log.info("2. Check back for escalations or completions");
  } else if (pending.length > 0) {
    log.info("1. Continue delegating pending tasks to Editor");
    log.info(`   bun scripts/delegate.ts <taskId>`);
  } else if (approved.length === tasks.length && tasks.length > 0) {
    log.success("All tasks approved! Story may be complete.");
    log.info("Consider marking story as completed");
  } else {
    log.info("No active tasks. Create tasks or advance to next phase.");
  }
}

// ============ CLI Entry Point ============

function printUsage(): void {
  console.log(`
Architect Review CLI

Review Editor's escalations and task status.

Usage:
  bun review.ts <storyId>

Shows:
- Overall task progress
- Tasks needing Architect attention (escalated, rejected, revision)
- Tasks awaiting approval
- Recommended next steps

Examples:
  bun review.ts abc123
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (!args[0] || args[0] === "--help" || args[0] === "-h") {
    printUsage();
    return;
  }

  await handleReview(args);
}

main().catch((err) => {
  log.error(err.message);
  process.exit(1);
});
