#!/usr/bin/env bun
import 'dotenv/config';
/**
 * Shared API client for skill scripts.
 * Wraps fetch with error handling and typed responses.
 *
 * Environment variables:
 *   BRAINY_API_URL    - API base URL (default: http://localhost:3090)
 *   BRAINY_PROJECT_ID - Default project UUID
 *   BRAINY_USER_ID    - Default user UUID
 */

export const API_URL = process.env.BRAINY_API_URL ?? "http://localhost:3090";
export const PROJECT_ID = process.env.BRAINY_PROJECT_ID ?? "3afb861a-b783-45a6-bba2-4b6d96468aeb";
export const USER_ID = process.env.BRAINY_USER_ID ?? "9d2ed549-6f26-4318-8ca5-e99bd5fc34de";

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/** GET request with typed response */
export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_URL}${path}`);
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Request failed" };
  }
}

/** POST request with typed response */
export async function apiPost<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

/** Estimate tokens from text (~4 chars per token) */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
