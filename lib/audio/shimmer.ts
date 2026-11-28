import { DEFAULT_CYCLE_LIMITS, periodsFromCycles, type Cycle, type CycleLimits } from "./cycles";

/**
 * Local shimmer (%): mean absolute difference between the peak amplitudes of
 * consecutive cycles, divided by the mean amplitude, times 100. Only cycles
 * joined by valid periods are compared.
 */
export function shimmerLocal(amps: number[], validLink: boolean[], maxAmplitudeFactor = DEFAULT_CYCLE_LIMITS.maxAmplitudeFactor): { percent: number; pairs: number } {
  let diffSum = 0;
  let pairs = 0;
  const used = new Set<number>();
  for (let i = 1; i < amps.length; i++) {
    if (!validLink[i - 1]) continue;
    const a = amps[i - 1]!;
    const b = amps[i]!;
    if (a <= 0 || b <= 0) continue;
    if (Math.max(a, b) / Math.min(a, b) > maxAmplitudeFactor) continue;
    diffSum += Math.abs(b - a);
    pairs++;
    used.add(i - 1);
    used.add(i);
  }
  if (pairs === 0) return { percent: NaN, pairs: 0 };
  let ampSum = 0;
  for (const i of used) ampSum += amps[i]!;
  return { percent: (diffSum / pairs / (ampSum / used.size)) * 100, pairs };
}

export function shimmerFromCycles(cycles: Cycle[], limits: CycleLimits = DEFAULT_CYCLE_LIMITS) {
  const periods = periodsFromCycles(cycles, limits);
  return shimmerLocal(
    cycles.map((c) => c.amp),
    periods.map((p) => Number.isFinite(p)),
    limits.maxAmplitudeFactor,
  );
}
