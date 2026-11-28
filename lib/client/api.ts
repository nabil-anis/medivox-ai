"use client";

import { isErrorCode, type ErrorCode } from "../errors";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; code: ErrorCode };

export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Errors that mean "try again when the connection is back". */
export function isQueueable(code: ErrorCode): boolean {
  return code === "offline" || code === "network" || code === "timeout";
}

/** POST JSON and turn every failure into an error code the UI can translate. */
export async function postJson<T>(url: string, body: unknown, timeoutMs = 60_000): Promise<ApiResult<T>> {
  if (isOffline()) return { ok: false, code: "offline" };
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) return { ok: false, code: "timeout" };
    return { ok: false, code: isOffline() ? "offline" : "network" };
  }
  if (!res.ok) return { ok: false, code: await errorCodeFrom(res) };
  try {
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, code: "unknown" };
  }
}

export async function errorCodeFrom(res: Response): Promise<ErrorCode> {
  try {
    const body = (await res.json()) as { error?: { code?: unknown } };
    if (isErrorCode(body.error?.code)) return body.error.code;
  } catch {
    // fall through
  }
  if (res.status === 429) return "too_many_requests";
  if (res.status === 413) return "payload_too_large";
  if (res.status === 503) return "missing_key";
  return "unknown";
}
