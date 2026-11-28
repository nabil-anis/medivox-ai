/// <reference lib="webworker" />
import { analyzeVoice } from "./analyze";

export interface WorkerRequest {
  samples: Float32Array;
  noise: Float32Array;
  sampleRate: number;
}

/** Runs the voice analysis off the main thread. Audio never leaves the device. */
self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  try {
    const { samples, noise, sampleRate } = e.data;
    (self as unknown as Worker).postMessage({ ok: true, analysis: analyzeVoice(samples, sampleRate, noise) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, error: err instanceof Error ? err.message : "Analysis failed" });
  }
};
