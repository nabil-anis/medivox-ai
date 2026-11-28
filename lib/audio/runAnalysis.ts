"use client";

import { analyzeVoice, type VoiceAnalysis } from "./analyze";
import type { Spectrum } from "./fft";

/**
 * Run the voice analysis in a Web Worker so the page stays responsive. If the
 * worker cannot start (for example offline before its script was ever loaded),
 * the same analysis runs on the main thread instead.
 */
export async function runAnalysisInWorker(samples: Float32Array, noise: Float32Array, sampleRate: number): Promise<VoiceAnalysis> {
  try {
    // Transfer copies, so the originals are still usable for the fallback.
    return await viaWorker(samples.slice(), noise.slice(), sampleRate);
  } catch {
    await new Promise((r) => setTimeout(r, 0)); // let the UI paint first
    return analyzeVoice(samples, sampleRate, noise);
  }
}

function viaWorker(samples: Float32Array, noise: Float32Array, sampleRate: number): Promise<VoiceAnalysis> {
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./analysis.worker.ts", import.meta.url), { type: "module" });
    } catch (err) {
      reject(err);
      return;
    }
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error("The analysis took too long."));
    }, 45_000);
    worker.onmessage = (e: MessageEvent<{ ok: true; analysis: VoiceAnalysis } | { ok: false; error: string }>) => {
      clearTimeout(timer);
      worker.terminate();
      if (e.data.ok) resolve(e.data.analysis);
      else reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      e.preventDefault();
      clearTimeout(timer);
      worker.terminate();
      reject(new Error(e.message || "The analysis failed."));
    };
    worker.postMessage({ samples, noise, sampleRate }, [samples.buffer, noise.buffer]);
  });
}

/** Keep at most ~300 points of the spectrum for storage (max-pooling keeps the harmonic peaks). */
export function compactSpectrum(s: Spectrum | null, maxPoints = 300): Spectrum | null {
  if (!s) return null;
  const step = Math.max(1, Math.ceil(s.freqs.length / maxPoints));
  const freqs: number[] = [];
  const db: number[] = [];
  for (let i = 0; i < s.freqs.length; i += step) {
    let best = i;
    for (let j = i; j < Math.min(i + step, s.freqs.length); j++) if (s.db[j]! > s.db[best]!) best = j;
    freqs.push(Math.round(s.freqs[best]! * 10) / 10);
    db.push(Math.round(s.db[best]! * 10) / 10);
  }
  return { freqs, db, harmonics: s.harmonics.map((h) => Math.round(h * 10) / 10) };
}
