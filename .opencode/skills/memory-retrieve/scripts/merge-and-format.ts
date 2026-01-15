#!/usr/bin/env bun
/**
 * Merges memory results, deduplicates, ranks, and formats output.
 *
 * Exit: 0
 */
import { log } from "../../lib/logger";
import { estimateTokens } from "../../lib/api";

interface Memory {
  id: string;
  content: string;
  type: string;
  authorType: string;
  createdAt: string;
  similarity?: number;
}

interface Summary {
  id: string;
  summaryType: string;
  content: string;
  createdAt: string;
  compressionRatio?: number;
}

interface MergeInput {
  memories: Memory[];
  summaries?: Summary[];
  searchMethod?: string;
}

function parseJsonArg(argName: string): unknown | null {
  const idx = process.argv.indexOf(argName);
  if (idx === -1 || idx + 1 >= process.argv.length) return null;
  try {
    return JSON.parse(process.argv[idx + 1]);
  } catch {
    return null;
  }
}

async function main() {
  const memories = (parseJsonArg("--memories") as Memory[]) ?? [];
  const summaries = (parseJsonArg("--summaries") as Summary[]) ?? [];
  const format = process.argv.includes("--format")
    ? process.argv[process.argv.indexOf("--format") + 1]
    : "text";
  const limitArg = process.argv.indexOf("--limit");
  const limit = limitArg !== -1 ? parseInt(process.argv[limitArg + 1], 10) : 50;

  log.step("📊", "Merging results...");
  log.tree([
    `Memories: ${memories.length}`,
    `Summaries: ${summaries.length}`,
    `Format: ${format}`,
    `Limit: ${limit}`,
  ]);
  log.blank();

  // Deduplicate by ID
  const seen = new Set<string>();
  const unique = memories.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  // Sort by similarity (if available) then by date
  const sorted = unique.sort((a, b) => {
    if (a.similarity !== undefined && b.similarity !== undefined) {
      return b.similarity - a.similarity;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const limited = sorted.slice(0, limit);
  const totalTokens =
    limited.reduce((sum, m) => sum + estimateTokens(m.content), 0) +
    summaries.reduce((sum, s) => sum + estimateTokens(s.content), 0);

  log.success(`Merged: ${limited.length} memories, ${summaries.length} summaries`);
  log.info(`Total tokens: ${totalTokens.toLocaleString()}`);
  log.blank();

  if (format === "json") {
    log.json({
      success: true,
      memories: limited,
      summaries,
      totalTokens,
      count: limited.length + summaries.length,
    });
    return;
  }

  // Text format
  let output = "";

  if (summaries.length > 0) {
    output += "## Summaries\n\n";
    for (const s of summaries) {
      output += `### ${s.summaryType} (${new Date(s.createdAt).toLocaleDateString()})\n`;
      output += s.content + "\n\n";
    }
  }

  if (limited.length > 0) {
    output += "## Memories\n\n";
    for (const m of limited) {
      const sim = m.similarity ? ` [${m.similarity.toFixed(2)}]` : "";
      const date = new Date(m.createdAt).toLocaleDateString();
      output += `- **${m.type}**${sim} (${date}): ${m.content}\n`;
    }
  }

  console.log(output);
  log.blank();
  log.json({
    success: true,
    memories: limited,
    summaries,
    totalTokens,
    count: limited.length + summaries.length,
  });
}

main();
