"use client";

import { startRecorder, type RecorderHandle } from "../audio/recorder";
import { resample, rms } from "../audio/dsp";
import { bytesToBase64, encodeWav } from "../audio/wav";
import { LIMITS } from "../limits";

/**
 * Push-to-talk capture with automatic end-of-speech detection (simple
 * voice-activity detection on loudness), returning a 16 kHz WAV clip.
 */
export interface Capture {
  /** 0..1 loudness of the last moment, for the animated mic ring. */
  level(): number;
  /** Seconds recorded so far. */
  seconds(): number;
  /** True once speech followed by ~1.2 s of quiet has been heard (time to send). */
  ended(): boolean;
  heardSpeech(): boolean;
  stop(): { mimeType: "audio/wav"; data: string } | null;
  cancel(): void;
}

const SPEECH_DBFS = -42;
const SILENCE_AFTER_SPEECH_S = 1.2;

export async function startCapture(): Promise<Capture> {
  const rec: RecorderHandle = await startRecorder({ speech: true });
  const sr = rec.sampleRate;
  let lastLen = 0;
  let speech = false;
  let quietSince = 0;
  let level = 0;

  const poll = () => {
    const n = rec.length();
    if (n - lastLen < sr * 0.05) return;
    const all = rec.snapshot();
    const tail = all.subarray(Math.max(0, n - Math.round(sr * 0.1)));
    const db = 20 * Math.log10(Math.max(rms(tail), 1e-9));
    level = Math.max(0, Math.min(1, (db + 60) / 50));
    if (db > SPEECH_DBFS) {
      speech = true;
      quietSince = 0;
    } else if (speech && !quietSince) {
      quietSince = n;
    }
    lastLen = n;
  };
  const timer = setInterval(poll, 80);

  const finish = () => {
    clearInterval(timer);
    return rec.stop();
  };

  return {
    level: () => level,
    seconds: () => rec.length() / sr,
    heardSpeech: () => speech,
    ended: () => (speech && quietSince > 0 && (rec.length() - quietSince) / sr >= SILENCE_AFTER_SPEECH_S) || rec.length() / sr >= LIMITS.maxAgentAudioSeconds,
    stop: () => {
      const samples = finish();
      if (!speech || samples.length < sr * 0.4) return null;
      const clip = samples.subarray(0, Math.min(samples.length, sr * LIMITS.maxAgentAudioSeconds));
      return { mimeType: "audio/wav", data: bytesToBase64(encodeWav(resample(clip, sr, 16000), 16000)) };
    },
    cancel: () => void finish(),
  };
}
