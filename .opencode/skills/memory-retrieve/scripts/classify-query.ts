#!/usr/bin/env bun
/**
 * Classifies a query to determine optimal search strategy.
 * Uses heuristics (no LLM) for speed and cost.
 *
 * Exit: 0 (always succeeds)
 */
import { log } from "../../lib/logger";

type QueryType = "none" | "recent" | "keyword" | "semantic";
type Confidence = "high" | "medium" | "low";

interface Classification {
  type: QueryType;
  confidence: Confidence;
  extractedLimit: number | null;
  reasoning: string[];
}

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been",
  "being", "have", "has", "had", "do", "does", "did", "will",
  "would", "could", "should", "may", "might", "must", "shall",
  "can", "of", "at", "by", "for", "with", "about", "to", "from",
  "in", "on", "it", "this", "that", "these", "those", "i", "me",
  "my", "we", "our", "you", "your",
]);

const QUESTION_WORDS = new Set([
  "what", "how", "why", "when", "where", "which", "who", "whom",
]);

function classify(query: string): Classification {
  const reasoning: string[] = [];
  const trimmed = query.trim();

  // Empty query
  if (!trimmed) {
    reasoning.push("Empty query");
    return { type: "none", confidence: "high", extractedLimit: null, reasoning };
  }

  const lower = trimmed.toLowerCase();
  const words = lower.split(/\s+/).filter((w) => w.length > 0);

  // Check for "recent" / "latest" / "last N" patterns
  const recentMatch = lower.match(/(?:last|recent|latest)\s*(\d+)?/);
  if (recentMatch) {
    const limit = recentMatch[1] ? parseInt(recentMatch[1], 10) : null;
    reasoning.push(`Temporal pattern: "${recentMatch[0]}"`);
    if (limit) reasoning.push(`Extracted limit: ${limit}`);
    return { type: "recent", confidence: "high", extractedLimit: limit, reasoning };
  }

  // Check for question format
  const hasQuestion = trimmed.includes("?") || QUESTION_WORDS.has(words[0]);
  if (hasQuestion) {
    reasoning.push("Question format detected");
  }

  // Count meaningful words (non-stopwords)
  const meaningful = words.filter((w) => !STOPWORDS.has(w) && w.length > 2);
  reasoning.push(`Words: ${words.length} total, ${meaningful.length} meaningful`);

  // Short queries with specific terms → keyword
  if (words.length <= 2 && meaningful.length > 0 && !hasQuestion) {
    reasoning.push("Short specific query → keyword search");
    return { type: "keyword", confidence: "medium", extractedLimit: null, reasoning };
  }

  // Questions or longer conceptual queries → semantic
  if (hasQuestion || meaningful.length >= 2) {
    reasoning.push("Conceptual query → semantic search");
    const confidence: Confidence = hasQuestion || meaningful.length >= 3 ? "high" : "medium";
    return { type: "semantic", confidence, extractedLimit: null, reasoning };
  }

  // Default to semantic with low confidence
  reasoning.push("Default → semantic search");
  return { type: "semantic", confidence: "low", extractedLimit: null, reasoning };
}

async function main() {
  const query = process.argv[2] ?? "";

  log.step("🔍", "Analyzing query...");
  log.info(`Input: "${query || "(empty)"}"`);
  log.blank();

  const result = classify(query);

  log.info(`Classification: ${result.type}`);
  log.info(`Confidence: ${result.confidence}`);
  if (result.extractedLimit) {
    log.info(`Extracted limit: ${result.extractedLimit}`);
  }
  log.info("Reasoning:");
  log.tree(result.reasoning);
  log.blank();

  log.json(result);
}

main();
