#!/usr/bin/env bun
/**
 * Stores a context preservation memory.
 *
 * Exit: 0 = success, 1 = error
 */
import { log } from "../../lib/logger";
import { apiPost, apiGet, estimateTokens } from "../../lib/api";

interface ProjectResponse {
  success: boolean;
  project?: { userId: string };
}

interface MemoryResponse {
  success: boolean;
  memoryId?: string;
  error?: string;
}

async function main() {
  const projectId = process.argv[2];
  const content = process.argv[3];
  const preservationType = process.argv[4] ?? "quick";

  if (!projectId || !content) {
    log.error("Usage: store-preservation.ts PROJECT_ID CONTENT [quick|full] [--quiet]");
    process.exit(1);
  }

  if (!["quick", "full"].includes(preservationType)) {
    log.error("Preservation type must be 'quick' or 'full'");
    process.exit(1);
  }

  log.step("💾", "Storing context preservation...");
  log.info(`Type: ${preservationType}`);
  log.info(`Content length: ${content.length.toLocaleString()} chars`);
  log.blank();

  // Get project to find userId
  const projRes = await apiGet<ProjectResponse>(`/v1/projects/${projectId}`);
  if (!projRes.ok || !projRes.data?.project) {
    log.error("Project not found");
    process.exit(1);
  }

  // Store as note with preservation metadata
  const res = await apiPost<MemoryResponse>(`/v1/projects/${projectId}/memories`, {
    content,
    type: "note",
    authorType: "agent",
    authorId: "context-preserve",
    metadata: {
      preservationType,
      preservedAt: new Date().toISOString(),
    },
  });

  if (!res.ok || !res.data?.success) {
    log.error(res.error ?? res.data?.error ?? "Failed to store preservation");
    process.exit(1);
  }

  const tokens = estimateTokens(content);

  // Parse content to count sections (if structured)
  const sections = (content.match(/^##\s+/gm) ?? []).length;

  log.success("Context preserved!");
  log.tree([
    `Memory ID: ${res.data.memoryId}`,
    `Type: ${preservationType}`,
    `Tokens: ${tokens.toLocaleString()}`,
    sections > 0 ? `Sections: ${sections}` : "Format: freeform",
  ]);

  log.blank();
  log.json({
    success: true,
    memoryId: res.data.memoryId,
    preservationType,
    tokenCount: tokens,
    sections,
  });
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
