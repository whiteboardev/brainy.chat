#!/usr/bin/env bun
import 'dotenv/config';
/*
 * @module Api
 * @scope .opencode/skills/codebase-index/lib
 * @category Utils
 * @group api-core
 */
/**
 * Shared API client for skill scripts.
 * Wraps fetch with error handling and typed responses.
 *
 * @example
 * const res = await apiPost("/v1/codebases", { name, path });
 * if (res.ok) { ... }
 */
export const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3000";
export const PROJECT_ID = process.env.BRAINY_PROJECT_ID ?? "3afb861a-b783-45a6-bba2-4b6d96468aeb";
export const USER_ID = process.env.BRAINY_USER_ID ?? "9d2ed549-6f26-4318-8ca5-e99bd5fc34de";
export const ACCESS_TOKEN = process.env.BRAINY_ACCESS_TOKEN ?? "";

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (ACCESS_TOKEN) {
      headers["Authorization"] = `Bearer ${ACCESS_TOKEN}`;
    }
    const res = await fetch(`${API_URL}${path}`, { headers });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Request failed" };
  }
}

export async function apiPost<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (ACCESS_TOKEN) {
      headers["Authorization"] = `Bearer ${ACCESS_TOKEN}`;
    }
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Request failed" };
  }
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
