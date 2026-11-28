import type { PitchFrame } from "./pitch";

/**
 * Harmonics-to-noise ratio. For each voiced frame, r is the normalised
 * autocorrelation at the pitch period; HNR = 10 * log10(r / (1 - r)).
 * The result is the mean over voiced frames (in dB).
 */
export const MAX_R = 0.99999; // caps HNR at 50 dB for perfectly clean tones

export function hnrFromR(r: number): number {
  const c = Math.min(Math.max(r, 1e-6), MAX_R);
  return 10 * Math.log10(c / (1 - c));
}

/** Normalised correlation between x[start..start+n) and x[start+lag..start+lag+n). */
export function normalizedCorrelation(x: Float32Array, start: number, n: number, lag: number): number {
  let xy = 0;
  let xx = 0;
  let yy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[start + i]!;
    const b = x[start + i + lag]!;
    xy += a * b;
    xx += a * a;
    yy += b * b;
  }
  const d = Math.sqrt(xx * yy);
  return d > 0 ? xy / d : 0;
}

export function computeHnr(samples: Float32Array, sampleRate: number, frames: PitchFrame[], frameSec = 0.04): { db: number; frames: number } {
  const n = Math.round(frameSec * sampleRate);
  const values: number[] = [];
  for (const f of frames) {
    if (f.f0 === null) continue;
    const lag0 = sampleRate / f.f0;
    const start = Math.round(f.time * sampleRate - n / 2);
    const maxLag = Math.ceil(lag0) + 2;
    if (start < 0 || start + n + maxLag >= samples.length) continue;
    // Search a few lags around the period and keep the best (the period is not a whole number of samples).
    let best = -1;
    for (let lag = Math.floor(lag0) - 1; lag <= Math.ceil(lag0) + 1; lag++) {
      if (lag < 2) continue;
      const r = normalizedCorrelation(samples, start, n, lag);
      if (r > best) best = r;
    }
    if (best > 0) values.push(hnrFromR(best));
  }
  if (!values.length) return { db: NaN, frames: 0 };
  return { db: values.reduce((a, b) => a + b, 0) / values.length, frames: values.length };
}
