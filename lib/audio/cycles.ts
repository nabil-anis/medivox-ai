import { parabolicPeak } from "./dsp";
import type { PitchFrame } from "./pitch";

/**
 * Find one waveform peak per glottal cycle, guided by the F0 track.
 * The time between consecutive peaks is the period; the peak height is the
 * cycle amplitude. These feed jitter and shimmer.
 */
export interface Cycle {
  /** Peak time in seconds (sub-sample precision). */
  time: number;
  /** Peak amplitude (absolute). */
  amp: number;
  /** Index of the voiced segment the cycle belongs to. */
  segment: number;
}

interface Segment {
  start: number;
  end: number;
}

/** Group consecutive voiced frames into segments (in samples). */
export function voicedSegments(frames: PitchFrame[], sampleRate: number, hopSec: number): Segment[] {
  const segs: Segment[] = [];
  let open: Segment | null = null;
  for (const f of frames) {
    const s = Math.round((f.time - hopSec / 2) * sampleRate);
    const e = Math.round((f.time + hopSec / 2) * sampleRate);
    if (f.f0 !== null) {
      if (open && s <= open.end + 1) open.end = e;
      else {
        open = { start: s, end: e };
        segs.push(open);
      }
    } else {
      open = null;
    }
  }
  return segs.filter((s) => s.end - s.start > 0.05 * sampleRate);
}

function f0At(frames: PitchFrame[], timeSec: number, hopSec: number): number | null {
  if (!frames.length) return null;
  const first = frames[0]!.time;
  let i = Math.round((timeSec - first) / hopSec);
  i = Math.min(Math.max(i, 0), frames.length - 1);
  for (let r = 0; r < 6; r++) {
    const a = frames[i - r]?.f0;
    if (a) return a;
    const b = frames[i + r]?.f0;
    if (b) return b;
  }
  return null;
}

function argMax(y: Float32Array, from: number, to: number): number {
  let best = from;
  for (let i = from + 1; i < to; i++) if (y[i]! > y[best]!) best = i;
  return best;
}

export function findCycles(samples: Float32Array, sampleRate: number, frames: PitchFrame[], hopSec: number): Cycle[] {
  // Use the polarity with the stronger peaks.
  let max = 0;
  let min = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]!;
    if (v > max) max = v;
    if (v < min) min = v;
  }
  const sign = max >= -min ? 1 : -1;
  const y = sign === 1 ? samples : samples.map((v) => -v);

  const cycles: Cycle[] = [];
  const segments = voicedSegments(frames, sampleRate, hopSec);
  segments.forEach((seg, segIndex) => {
    const start = Math.max(1, seg.start);
    const end = Math.min(y.length - 1, seg.end);
    const firstF0 = f0At(frames, start / sampleRate, hopSec);
    if (!firstF0) return;
    let t = argMax(y, start, Math.min(end, start + Math.round(sampleRate / firstF0)));
    while (t < end - 1) {
      if (t > 0 && t < y.length - 1) {
        const p = parabolicPeak(y[t - 1]!, y[t]!, y[t + 1]!);
        if (p.value > 0) cycles.push({ time: (t + p.offset) / sampleRate, amp: p.value, segment: segIndex });
      }
      const f0 = f0At(frames, t / sampleRate, hopSec);
      if (!f0) break;
      const period = sampleRate / f0;
      const from = t + Math.max(1, Math.round(0.7 * period));
      const to = Math.min(end, t + Math.round(1.3 * period) + 1);
      if (from >= to) break;
      t = argMax(y, from, to);
    }
  });
  return cycles;
}

export interface CycleLimits {
  minF0: number;
  maxF0: number;
  /** Largest allowed ratio between consecutive periods (Praat: 1.3). */
  maxPeriodFactor: number;
  /** Largest allowed ratio between consecutive amplitudes (Praat: 1.6). */
  maxAmplitudeFactor: number;
}

export const DEFAULT_CYCLE_LIMITS: CycleLimits = { minF0: 60, maxF0: 600, maxPeriodFactor: 1.3, maxAmplitudeFactor: 1.6 };

/** Periods (seconds) between consecutive cycles in the same segment; NaN marks a gap. */
export function periodsFromCycles(cycles: Cycle[], limits: CycleLimits = DEFAULT_CYCLE_LIMITS): number[] {
  const periods: number[] = [];
  for (let i = 1; i < cycles.length; i++) {
    const a = cycles[i - 1]!;
    const b = cycles[i]!;
    const p = b.time - a.time;
    const valid = a.segment === b.segment && p >= 1 / limits.maxF0 && p <= 1 / limits.minF0;
    periods.push(valid ? p : NaN);
  }
  return periods;
}
