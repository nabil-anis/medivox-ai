import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Rate limiting. On Vercel, set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * so limits are shared across all serverless instances. Without them (local
 * development and tests) an in-memory sliding window is used per instance.
 */
export const RATE_LIMITS = {
  chat: { limit: 20, windowSec: 60 },
  voice: { limit: 10, windowSec: 60 },
  identify: { limit: 10, windowSec: 60 },
  check: { limit: 6, windowSec: 60 },
  share: { limit: 10, windowSec: 60 },
  agent: { limit: 15, windowSec: 60 },
  health: { limit: 5, windowSec: 60 },
  live: { limit: 8, windowSec: 60 },
  labels: { limit: 30, windowSec: 60 },
} as const;
export type RateRoute = keyof typeof RATE_LIMITS;

export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

/* ---- in-memory fallback ---- */
const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

export function checkMemoryLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (now - lastSweep > 5 * 60_000) {
    for (const [k, times] of buckets) if (times.every((t) => now - t > windowMs)) buckets.delete(k);
    lastSweep = now;
  }
  const times = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (times.length >= limit) {
    buckets.set(key, times);
    return false;
  }
  times.push(now);
  buckets.set(key, times);
  return true;
}

/** Only for automated tests that make many requests quickly; defaults to 1 (the real limits). */
function scale(): number {
  const n = Number(process.env.RATE_LIMIT_SCALE);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/* ---- Upstash ---- */
let upstash: Record<RateRoute, Ratelimit> | null | undefined;

function getUpstash(): Record<RateRoute, Ratelimit> | null {
  if (upstash !== undefined) return upstash;
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return (upstash = null);
  const redis = new Redis({ url, token });
  const make = (r: RateRoute) =>
    new Ratelimit({ redis, prefix: `medivox:${r}`, limiter: Ratelimit.slidingWindow(RATE_LIMITS[r].limit, `${RATE_LIMITS[r].windowSec} s`) });
  upstash = { chat: make("chat"), voice: make("voice"), identify: make("identify"), check: make("check"), share: make("share"), agent: make("agent"), health: make("health"), live: make("live"), labels: make("labels") };
  return upstash;
}

/** Returns true when the request may go ahead. If Upstash is unreachable, falls back to memory. */
export async function allowRequest(req: Request, route: RateRoute): Promise<boolean> {
  const key = clientKey(req);
  const rl = getUpstash();
  if (rl) {
    try {
      const { success } = await rl[route].limit(key);
      return success;
    } catch {
      // fall through to the in-memory limiter
    }
  }
  const { limit, windowSec } = RATE_LIMITS[route];
  return checkMemoryLimit(`${route}:${key}`, Math.round(limit * scale()), windowSec * 1000);
}
