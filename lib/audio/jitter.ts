import { DEFAULT_CYCLE_LIMITS, periodsFromCycles, type Cycle, type CycleLimits } from "./cycles";

/**
 * Local jitter (%): mean absolute difference between consecutive periods,
 * divided by the mean period, times 100.
 */
export function jitterLocal(periods: number[], maxPeriodFactor = DEFAULT_CYCLE_LIMITS.maxPeriodFactor): { percent: number; pairs: number } {
  let diffSum = 0;
  let pairs = 0;
  const used = new Set<number>();
  for (let i = 1; i < periods.length; i++) {
    const a = periods[i - 1]!;
    const b = periods[i]!;
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.max(a, b) / Math.min(a, b) > maxPeriodFactor) continue;
    diffSum += Math.abs(b - a);
    pairs++;
    used.add(i - 1);
    used.add(i);
  }
  if (pairs === 0) return { percent: NaN, pairs: 0 };
  let periodSum = 0;
  for (const i of used) periodSum += periods[i]!;
  const meanPeriod = periodSum / used.size;
  return { percent: (diffSum / pairs / meanPeriod) * 100, pairs };
}

export function jitterFromCycles(cycles: Cycle[], limits: CycleLimits = DEFAULT_CYCLE_LIMITS) {
  return jitterLocal(periodsFromCycles(cycles, limits), limits.maxPeriodFactor);
}
