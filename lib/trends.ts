/**
 * Voice trend alerts. After at least three sessions, each new reading is
 * compared with the person's own baseline. A gentle "worth watching" note is
 * shown only if a measure keeps drifting in the same direction over several
 * weeks. This is never a diagnosis.
 */
import type { VoiceFeatures } from "./gemini/schemas";

export type TrendMetric = "jitter" | "shimmer" | "hnr" | "f0sd";

export interface TrendPoint {
  createdAt: number;
  features: VoiceFeatures;
}

export interface TrendAlert {
  metric: TrendMetric;
  direction: "up" | "down";
  sessions: number;
  days: number;
  baseline: number;
  latest: number;
}

export const TREND_RULES: Record<TrendMetric, { value: (f: VoiceFeatures) => number; worse: "up" | "down"; minChange: (baseline: number) => number }> = {
  // Relative changes for jitter, shimmer and pitch variation; absolute dB for HNR.
  jitter: { value: (f) => f.jitterLocalPct, worse: "up", minChange: (b) => Math.max(0.3, b * 0.5) },
  shimmer: { value: (f) => f.shimmerLocalPct, worse: "up", minChange: (b) => Math.max(1, b * 0.4) },
  hnr: { value: (f) => f.hnrDb, worse: "down", minChange: () => 3 },
  f0sd: { value: (f) => f.f0SdHz, worse: "up", minChange: (b) => Math.max(1.5, b * 0.5) },
};

export const MIN_SESSIONS = 3;
/** "Several weeks": the drifting readings must span at least this many days. */
export const MIN_SPAN_DAYS = 14;
/** How many of the latest readings must all keep moving away from the baseline. */
export const RUN_LENGTH = 3;

const DAY = 24 * 60 * 60 * 1000;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Baseline = median of the readings before the latest run (at least the first one).
 * Alert when the last RUN_LENGTH readings each move further in the "worse"
 * direction, the latest is beyond the threshold, and they span ≥ MIN_SPAN_DAYS.
 */
export function detectTrends(points: TrendPoint[]): TrendAlert[] {
  const sorted = [...points].sort((a, b) => a.createdAt - b.createdAt);
  if (sorted.length < MIN_SESSIONS) return [];
  const alerts: TrendAlert[] = [];
  const runStart = Math.max(1, sorted.length - RUN_LENGTH);
  const run = sorted.slice(runStart - 1); // includes the last baseline point as the run's anchor
  const baseSet = sorted.slice(0, runStart);
  const spanDays = (sorted[sorted.length - 1]!.createdAt - sorted[runStart - 1]!.createdAt) / DAY;
  if (spanDays < MIN_SPAN_DAYS) return [];

  for (const metric of Object.keys(TREND_RULES) as TrendMetric[]) {
    const rule = TREND_RULES[metric];
    const baseline = median(baseSet.map((p) => rule.value(p.features)));
    const values = run.map((p) => rule.value(p.features));
    const sign = rule.worse === "up" ? 1 : -1;
    const monotonic = values.every((v, i) => i === 0 || sign * (v - values[i - 1]!) > 0);
    const latest = values[values.length - 1]!;
    const change = sign * (latest - baseline);
    if (monotonic && change >= rule.minChange(Math.abs(baseline))) {
      alerts.push({ metric, direction: rule.worse, sessions: values.length - 1, days: Math.round(spanDays), baseline, latest });
    }
  }
  return alerts;
}
