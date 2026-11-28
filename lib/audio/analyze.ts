import type { VoiceFeatures } from "../gemini/schemas";
import { findCycles, voicedSegments } from "./cycles";
import { removeDc } from "./dsp";
import { averageSpectrum, type Spectrum } from "./fft";
import { computeHnr } from "./hnr";
import { jitterFromCycles } from "./jitter";
import { DEFAULT_PITCH_OPTIONS, pitchStats, trackPitch } from "./pitch";
import { assessQuality, type QualityReport } from "./quality";
import { shimmerFromCycles } from "./shimmer";

/** Everything the Voice Check needs from one recording. Pure function: runs in a Web Worker and in tests. */
export interface VoiceAnalysis {
  quality: QualityReport;
  features: VoiceFeatures | null;
  spectrum: Spectrum | null;
  /** F0 per 10 ms frame (null = unvoiced), for a small pitch plot. */
  f0Track: (number | null)[];
  /** About 600 min/max pairs for drawing the waveform. */
  waveform: number[];
}

export function waveformPreview(x: Float32Array, points = 600): number[] {
  const out: number[] = [];
  const step = Math.max(1, Math.floor(x.length / points));
  for (let i = 0; i + step <= x.length; i += step) {
    let lo = 0;
    let hi = 0;
    for (let j = i; j < i + step; j++) {
      const v = x[j]!;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    out.push(Number(lo.toFixed(4)), Number(hi.toFixed(4)));
  }
  return out;
}

export function analyzeVoice(input: Float32Array, sampleRate: number, noise?: Float32Array): VoiceAnalysis {
  const samples = removeDc(input);
  const hop = DEFAULT_PITCH_OPTIONS.hopSec;
  const frames = trackPitch(samples, sampleRate);
  const stats = pitchStats(frames);
  const voicedDurationSec = stats.voicedFrames * hop;
  const nonSilent = frames.filter((f) => f.rms >= DEFAULT_PITCH_OPTIONS.silenceRms).length;
  const voicedFraction = nonSilent ? stats.voicedFrames / nonSilent : 0;

  const quality = assessQuality({
    samples: input,
    sampleRate,
    noise,
    voicedDurationSec,
    voicedFraction,
  });

  const f0Track = frames.map((f) => (f.f0 === null ? null : Number(f.f0.toFixed(2))));
  const waveform = waveformPreview(input);

  if (!quality.ok || !Number.isFinite(stats.meanHz)) {
    return { quality, features: null, spectrum: null, f0Track, waveform };
  }

  const cycles = findCycles(samples, sampleRate, frames, hop);
  const jitter = jitterFromCycles(cycles);
  const shimmer = shimmerFromCycles(cycles);
  const hnr = computeHnr(samples, sampleRate, frames);

  const segments = voicedSegments(frames, sampleRate, hop);
  const longest = segments.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a), segments[0] ?? { start: 0, end: samples.length });
  const spectrum = averageSpectrum(samples, sampleRate, longest, stats.meanHz);

  if (!Number.isFinite(jitter.percent) || !Number.isFinite(shimmer.percent) || !Number.isFinite(hnr.db)) {
    return {
      quality: {
        ...quality,
        ok: false,
        issues: [
          {
            code: "no_voice",
            message: "We could not measure enough voice cycles in the recording.",
            fix: 'Say one long, steady "aaah" at a comfortable pitch, without stopping or changing the sound.',
          },
        ],
      },
      features: null,
      spectrum,
      f0Track,
      waveform,
    };
  }

  const round = (n: number, d: number) => Number(n.toFixed(d));
  const features: VoiceFeatures = {
    sampleRate,
    durationSec: round(quality.durationSec, 2),
    voicedDurationSec: round(voicedDurationSec, 2),
    f0MeanHz: round(stats.meanHz, 2),
    f0SdHz: round(stats.sdHz, 2),
    f0MinHz: round(stats.minHz, 2),
    f0MaxHz: round(stats.maxHz, 2),
    jitterLocalPct: round(jitter.percent, 3),
    shimmerLocalPct: round(shimmer.percent, 3),
    hnrDb: round(Math.min(hnr.db, 60), 2),
    rmsDbfs: round(Math.max(quality.rmsDbfs, -150), 2),
    peakDbfs: round(Math.max(quality.peakDbfs, -150), 2),
    snrDb: quality.snrDb === null ? null : round(Math.min(Math.max(quality.snrDb, -50), 150), 2),
    periodsUsed: jitter.pairs + 1,
  };
  return { quality, features, spectrum, f0Track, waveform };
}

/** Reference values shown next to the results (MDVP, as cited in Praat). */
export const REFERENCE_VALUES = {
  jitterLocalPct: 1.04,
  shimmerLocalPct: 3.81,
} as const;
