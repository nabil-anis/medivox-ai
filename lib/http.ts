/** Small helpers for calling outside services with a timeout and one retry. */

export class HttpStatusError extends Error {
  constructor(readonly status: number, message?: string) {
    super(message ?? `HTTP ${status}`);
    this.name = "HttpStatusError";
  }
}

export function isTemporaryStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export function isTimeoutError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "AbortError" || err.name === "TimeoutError" || /timed? ?out/i.test(err.message))
  );
}

/** Network failures from fetch are TypeErrors ("fetch failed"). */
export function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError || (err instanceof Error && /fetch failed|ECONNRESET|ENOTFOUND|ECONNREFUSED|socket/i.test(err.message));
}

export interface RetryOptions {
  retries?: number;
  delayMs?: number;
  shouldRetry: (err: unknown) => boolean;
}

/** Run fn; on a temporary error, wait and try again (once by default). */
export async function withRetry<T>(fn: (attempt: number) => Promise<T>, opts: RetryOptions): Promise<T> {
  const retries = opts.retries ?? 1;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt === retries || !opts.shouldRetry(err)) throw err;
      await new Promise((r) => setTimeout(r, (opts.delayMs ?? 600) * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function fetchWithTimeout(url: string, init: RequestInit & { timeoutMs: number }): Promise<Response> {
  const { timeoutMs, ...rest } = init;
  return fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) });
}
