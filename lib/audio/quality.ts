import { peakAbs, rms, toDb } from "./dsp";
import type { RecordingQuality } from "../gemini/schemas";

/** Recording checks run before any analysis result is shown (spec section 5, step 4). */
export type QualityIssueCode = "silent" | "too_short" | "clipped" | "noisy" | "no_voice";

export interface QualityIssue {
  code: QualityIssueCode;
  message: string;
  fix: string;
}

export interface QualityInput {
  samples: Float32Array;
  sampleRate: number;
  /** Optional room-noise sample recorded just before the voice. */
  noise?: Float32Array;
  voicedDurationSec: number;
  /** Fraction of non-silent frames that were voiced (0..1). */
  voicedFraction: number;
}

export interface QualityReport {
  ok: boolean;
  issues: QualityIssue[];
  rating: RecordingQuality;
  durationSec: number;
  rmsDbfs: number;
  peakDbfs: number;
  clippedFraction: number;
  snrDb: number | null;
}

export const QUALITY_LIMITS = {
  /** Recordings are 10 s; accept 6 s or more so a short pause at the start does not fail the check. */
  minDurationSec: 6,
  minVoicedSec: 4,
  silenceDbfs: -50,
  clipLevel: 0.99,
  maxClippedFraction: 0.001,
  minSnrDb: 15,
  minVoicedFraction: 0.5,
} as const;

const MESSAGES: Record<QualityIssueCode, Omit<QualityIssue, "code">> = {
  silent: {
    message: "We could not hear any sound in the recording.",
    fix: "Check that the right microphone is selected and not muted, then hold it about 15 to 20 cm from your mouth.",
  },
  too_short: {
    message: "The recording was too short to measure.",
    fix: "Keep saying one steady \"aaah\" for the full 10 seconds.",
  },
  clipped: {
    message: "The recording was too loud and got distorted (clipped).",
    fix: "Move the microphone a little further away or say \"aaah\" a bit more softly.",
  },
  noisy: {
    message: "There was too much background noise compared with your voice.",
    fix: "Move to a quieter room, turn off fans or the TV, and keep the microphone close.",
  },
  no_voice: {
    message: "We could not find a steady voice in the recording.",
    fix: "Say one long, steady \"aaah\" at a comfortable pitch, without stopping or changing the sound.",
  },
};

function issue(code: QualityIssueCode): QualityIssue {
  return { code, ...MESSAGES[code] };
}

export function assessQuality(input: QualityInput): QualityReport {
  const { samples, sampleRate, noise } = input;
  const durationSec = samples.length / sampleRate;
  const level = rms(samples);
  const rmsDbfs = toDb(level);
  const peakDbfs = toDb(peakAbs(samples));
  let clipped = 0;
  for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i]!) >= QUALITY_LIMITS.clipLevel) clipped++;
  const clippedFraction = samples.length ? clipped / samples.length : 0;
  const noiseLevel = noise && noise.length > sampleRate * 0.2 ? rms(noise) : null;
  const snrDb = noiseLevel === null ? null : toDb(level) - toDb(noiseLevel);

  const issues: QualityIssue[] = [];
  if (durationSec < QUALITY_LIMITS.minDurationSec) issues.push(issue("too_short"));
  if (rmsDbfs < QUALITY_LIMITS.silenceDbfs) {
    issues.push(issue("silent"));
  } else {
    if (clippedFraction > QUALITY_LIMITS.maxClippedFraction) issues.push(issue("clipped"));
    if (snrDb !== null && snrDb < QUALITY_LIMITS.minSnrDb) issues.push(issue("noisy"));
    else if (input.voicedFraction < QUALITY_LIMITS.minVoicedFraction && input.voicedDurationSec >= 0.5) issues.push(issue("noisy"));
    if (input.voicedDurationSec < QUALITY_LIMITS.minVoicedSec && !issues.some((i) => i.code === "noisy")) {
      issues.push(issue(durationSec < QUALITY_LIMITS.minDurationSec ? "too_short" : "no_voice"));
    }
  }
  const unique = issues.filter((v, i, arr) => arr.findIndex((o) => o.code === v.code) === i);

  let rating: RecordingQuality = "poor";
  const snrForRating = snrDb ?? 25; // unknown room noise: never rate above "fair" from SNR alone
  if (snrForRating >= 30 && input.voicedFraction >= 0.8) rating = "good";
  else if (snrForRating >= 20 && input.voicedFraction >= 0.6) rating = "fair";

  return { ok: unique.length === 0, issues: unique, rating, durationSec, rmsDbfs, peakDbfs, clippedFraction, snrDb };
}
