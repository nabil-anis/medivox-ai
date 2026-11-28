import { decimate, parabolicPeak, rms } from "./dsp";

/**
 * Pitch (F0) tracking with the YIN algorithm (de Cheveigné & Kawahara, 2002)
 * on short overlapping frames. The signal is first decimated to about 16 kHz
 * to keep it fast; F0 accuracy stays well under 1 Hz thanks to interpolation.
 */

export interface PitchOptions {
  minF0: number;
  maxF0: number;
  frameSec: number;
  hopSec: number;
  /** YIN absolute threshold on the cumulative mean normalised difference. */
  threshold: number;
  /** Frames with a CMND minimum above this are treated as unvoiced. */
  voicingLimit: number;
  /** Frames quieter than this RMS (linear, full scale = 1) are treated as unvoiced. */
  silenceRms: number;
}

export const DEFAULT_PITCH_OPTIONS: PitchOptions = {
  minF0: 60,
  maxF0: 600,
  frameSec: 0.03,
  hopSec: 0.01,
  threshold: 0.15,
  voicingLimit: 0.35,
  silenceRms: 0.003,
};

export interface PitchFrame {
  /** Centre of the frame in seconds. */
  time: number;
  /** F0 in Hz, or null when unvoiced. */
  f0: number | null;
  /** 1 − CMND at the chosen lag: near 1 for a clean periodic signal. */
  clarity: number;
  rms: number;
}

/** YIN on one frame. Returns the fractional lag (in samples) or null. */
export function yinLag(
  x: Float32Array,
  start: number,
  windowLen: number,
  minLag: number,
  maxLag: number,
  threshold: number,
): { lag: number; cmnd: number } | null {
  if (start + windowLen + maxLag + 1 > x.length) return null;
  const d = new Float64Array(maxLag + 2);
  for (let tau = 1; tau <= maxLag + 1; tau++) {
    let sum = 0;
    for (let j = 0; j < windowLen; j++) {
      const diff = x[start + j]! - x[start + j + tau]!;
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  // Cumulative mean normalised difference.
  const cmnd = new Float64Array(maxLag + 2);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag + 1; tau++) {
    running += d[tau]!;
    cmnd[tau] = running > 0 ? (d[tau]! * tau) / running : 1;
  }
  let chosen = -1;
  for (let tau = minLag; tau <= maxLag; tau++) {
    if (cmnd[tau]! < threshold) {
      while (tau + 1 <= maxLag && cmnd[tau + 1]! < cmnd[tau]!) tau++;
      chosen = tau;
      break;
    }
  }
  if (chosen === -1) {
    // No dip under the threshold: take the global minimum (may be unvoiced).
    let best = minLag;
    for (let tau = minLag + 1; tau <= maxLag; tau++) if (cmnd[tau]! < cmnd[best]!) best = tau;
    chosen = best;
  }
  const { offset } = parabolicPeak(-cmnd[chosen - 1]!, -cmnd[chosen]!, -cmnd[chosen + 1]!);
  return { lag: chosen + offset, cmnd: cmnd[chosen]! };
}

export function decimationFactor(sampleRate: number): number {
  return Math.max(1, Math.floor(sampleRate / 16000));
}

export function trackPitch(samples: Float32Array, sampleRate: number, options: Partial<PitchOptions> = {}): PitchFrame[] {
  const opt = { ...DEFAULT_PITCH_OPTIONS, ...options };
  const factor = decimationFactor(sampleRate);
  const x = decimate(samples, factor);
  const sr = sampleRate / factor;
  const windowLen = Math.round(opt.frameSec * sr);
  const hop = Math.round(opt.hopSec * sr);
  const minLag = Math.max(2, Math.floor(sr / opt.maxF0));
  const maxLag = Math.ceil(sr / opt.minF0);
  const frames: PitchFrame[] = [];
  for (let start = 0; start + windowLen + maxLag + 1 <= x.length; start += hop) {
    const frameRms = rms(x, start, start + windowLen + maxLag);
    const time = (start + (windowLen + maxLag) / 2) / sr;
    if (frameRms < opt.silenceRms) {
      frames.push({ time, f0: null, clarity: 0, rms: frameRms });
      continue;
    }
    const res = yinLag(x, start, windowLen, minLag, maxLag, opt.threshold);
    if (!res) break;
    const f0 = sr / res.lag;
    const voiced = res.cmnd <= opt.voicingLimit && f0 >= opt.minF0 && f0 <= opt.maxF0;
    frames.push({ time, f0: voiced ? f0 : null, clarity: Math.max(0, 1 - res.cmnd), rms: frameRms });
  }
  return removeOctaveJumps(frames);
}

/** Drop isolated frames whose F0 is about double or half of their neighbours (typical octave errors). */
function removeOctaveJumps(frames: PitchFrame[]): PitchFrame[] {
  const voiced = frames.filter((f) => f.f0 !== null).map((f) => f.f0!).sort((a, b) => a - b);
  if (voiced.length < 5) return frames;
  const median = voiced[Math.floor(voiced.length / 2)]!;
  return frames.map((f) => {
    if (f.f0 === null) return f;
    const ratio = f.f0 / median;
    if (ratio > 1.7 || ratio < 0.6) return { ...f, f0: null };
    return f;
  });
}

export interface PitchStats {
  meanHz: number;
  sdHz: number;
  minHz: number;
  maxHz: number;
  voicedFrames: number;
  totalFrames: number;
}

export function pitchStats(frames: PitchFrame[]): PitchStats {
  const f0s = frames.filter((f) => f.f0 !== null).map((f) => f.f0!);
  const n = f0s.length;
  const meanHz = n ? f0s.reduce((a, b) => a + b, 0) / n : NaN;
  const sdHz = n > 1 ? Math.sqrt(f0s.reduce((a, v) => a + (v - meanHz) ** 2, 0) / (n - 1)) : 0;
  return {
    meanHz,
    sdHz,
    minHz: n ? Math.min(...f0s) : NaN,
    maxHz: n ? Math.max(...f0s) : NaN,
    voicedFrames: n,
    totalFrames: frames.length,
  };
}
