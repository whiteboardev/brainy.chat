#!/usr/bin/env bun
/*
 * @module CodebaseIndex
 * @scope .opencode/skills/codebase-index/lib/scripts
 * @uses fs/promises, path, logger
 * @category codebase-index
 * @group validation
 */
/**
 * Validates a codebase path.
 * Checks that path exists and is a valid directory.
 *
 * @example
 * bun run validate-path.ts PATH [--quiet]
 *
 * @param {string} PATH - Directory path to validate
 * @param {string} [OPTIONS] - --quiet
 * @returns {Promise<void>}
 * @throws {Error} If path validation fails
 */
import { config } from 'dotenv';
import { log } from "../../lib/logger";
import { stat } from "fs/promises";
import { resolve } from "path";

const OPENAI_API_KEY = config({ path: '../../.env' }).OPENAI_API_KEY;

interface ValidationResult {
  valid: boolean;
  path: string;
  absolutePath: string;
  exists: boolean;
  isDirectory: boolean;
  errors: string[];
}

async function main(): Promise<void> {
  const inputPath = process.argv[2];

  if (!inputPath) {
    log.error("Usage: validate-path.ts PATH [--quiet]");
    process.exit(1);
  }

  const absolutePath = resolve(inputPath);
  const errors: string[] = [];

  log.step("🔎", "Validating codebase path...");
  log.info(`Path: ${inputPath}`);
  log.info(`Absolute: ${absolutePath}`);
  log.blank();

  const exists: boolean = (() => {
    try {
      stat(absolutePath);
      return true;
    } catch {
      return false;
    }
  })();

  let isDirectory = false;

  if (exists) {
    try {
      const pathStat = await stat(absolutePath);
      isDirectory = pathStat.isDirectory();
      if (!isDirectory) {
        errors.push("Path is not a directory");
      }
    } catch (e) {
      errors.push(`Failed to stat path: ${e instanceof Error ? e.message : "Unknown error"}`);
    }
  } else {
    errors.push("Path does not exist");
  }

  if (errors.length > 0) {
    log.error(errors.join(", "));
    log.blank();

    const result: ValidationResult = {
      valid: false,
      path: inputPath,
      absolutePath,
      exists,
      isDirectory,
      errors,
    };

    log.json(result);
    process.exit(1);
  }

  log.success("Path validated successfully");
  log.blank();

  const result: ValidationResult = {
    valid: true,
    path: inputPath,
    absolutePath,
    exists,
    isDirectory,
    errors: [],
  };

  log.json(result);
}

main().catch((e) => {
  log.error(e.message);
  process.exit(1);
});
