import { describe, expect, it } from "vitest";
import { analyzeVoice } from "@/lib/audio/analyze";
import { findCycles } from "@/lib/audio/cycles";
import { computeHnr, hnrFromR } from "@/lib/audio/hnr";
import { jitterFromCycles, jitterLocal } from "@/lib/audio/jitter";
import { pitchStats, trackPitch } from "@/lib/audio/pitch";
import { assessQuality } from "@/lib/audio/quality";
import { shimmerFromCycles } from "@/lib/audio/shimmer";
import { fft } from "@/lib/audio/fft";
import { addNoise, noise, perturbedTone, sine } from "./signals";

describe("pitch (F0)", () => {
  for (const sr of [48000, 44100, 16000]) {
    it(`finds a 200 Hz tone within 1 Hz at ${sr} Hz`, () => {
      const stats = pitchStats(trackPitch(sine(200, 2, sr), sr));
      expect(stats.voicedFrames).toBeGreaterThan(150);
      expect(Math.abs(stats.meanHz - 200)).toBeLessThan(1);
      expect(stats.sdHz).toBeLessThan(0.5);
    });
  }

  it("tracks other pitches (110 Hz and 330 Hz)", () => {
    for (const f of [110, 330]) {
      const stats = pitchStats(trackPitch(sine(f, 1.5, 48000), 48000));
      expect(Math.abs(stats.meanHz - f)).toBeLessThan(1);
    }
  });

  it("marks silence as unvoiced", () => {
    const stats = pitchStats(trackPitch(new Float32Array(48000), 48000));
    expect(stats.voicedFrames).toBe(0);
  });
});

describe("jitter and shimmer", () => {
  it("are near zero for a pure 200 Hz tone", () => {
    const sr = 48000;
    const x = sine(200, 3, sr);
    const frames = trackPitch(x, sr);
    const cycles = findCycles(x, sr, frames, 0.01);
    expect(cycles.length).toBeGreaterThan(500);
    expect(jitterFromCycles(cycles).percent).toBeLessThan(0.05);
    expect(shimmerFromCycles(cycles).percent).toBeLessThan(0.05);
  });

  it("are near zero for a 200 Hz tone at 44.1 kHz (non-integer period)", () => {
    const sr = 44100;
    const x = sine(200, 3, sr);
    const cycles = findCycles(x, sr, trackPitch(x, sr), 0.01);
    expect(jitterFromCycles(cycles).percent).toBeLessThan(0.05);
    expect(shimmerFromCycles(cycles).percent).toBeLessThan(0.05);
  });

  const cases = [
    { jitter: 0.01, shimmer: 0.05, seed: 3 },
    { jitter: 0.02, shimmer: 0.1, seed: 5 },
    { jitter: 0.005, shimmer: 0.03, seed: 9 },
  ];
  for (const c of cases) {
    it(`measure added jitter ±${c.jitter * 100}% and shimmer ±${c.shimmer * 100}% closely`, () => {
      const sr = 48000;
      const { signal, trueJitterPct, trueShimmerPct } = perturbedTone({
        f0: 200,
        seconds: 4,
        sampleRate: sr,
        jitterFraction: c.jitter,
        shimmerFraction: c.shimmer,
        seed: c.seed,
      });
      const frames = trackPitch(signal, sr);
      const cycles = findCycles(signal, sr, frames, 0.01);
      const j = jitterFromCycles(cycles).percent;
      const s = shimmerFromCycles(cycles).percent;
      // Within 10 % of the true value (plus a tiny absolute allowance).
      expect(Math.abs(j - trueJitterPct)).toBeLessThan(trueJitterPct * 0.1 + 0.02);
      expect(Math.abs(s - trueShimmerPct)).toBeLessThan(trueShimmerPct * 0.1 + 0.05);
    });
  }

  it("jitterLocal follows the definition", () => {
    // periods 10, 11, 10 ms -> diffs 1, 1 -> mean 1 / mean period 10.333 = 9.68 %
    const r = jitterLocal([0.01, 0.011, 0.01]);
    expect(r.percent).toBeCloseTo((0.001 / (0.031 / 3)) * 100, 6);
  });
});

describe("HNR", () => {
  it("uses 10*log10(r/(1-r))", () => {
    expect(hnrFromR(0.5)).toBeCloseTo(0, 6);
    expect(hnrFromR(0.99)).toBeCloseTo(10 * Math.log10(99), 6);
  });

  it("is very high for a clean tone and close to the SNR for a noisy tone", () => {
    const sr = 48000;
    const clean = sine(200, 2, sr, 0.5);
    expect(computeHnr(clean, sr, trackPitch(clean, sr)).db).toBeGreaterThan(40);
    // Sine RMS = 0.5/sqrt(2); noise RMS chosen for 20 dB SNR.
    const noiseRms = 0.5 / Math.SQRT2 / 10;
    const noisy = addNoise(clean, noiseRms);
    const hnr = computeHnr(noisy, sr, trackPitch(noisy, sr)).db;
    expect(hnr).toBeGreaterThan(17);
    expect(hnr).toBeLessThan(23);
  });
});

describe("quality checks", () => {
  const sr = 48000;
  it("rejects silence", () => {
    const a = analyzeVoice(new Float32Array(sr * 5), sr);
    expect(a.quality.ok).toBe(false);
    expect(a.quality.issues.map((i) => i.code)).toContain("silent");
    expect(a.features).toBeNull();
  });

  it("rejects clipped audio", () => {
    const loud = sine(200, 5, sr, 1.6).map((v) => Math.max(-1, Math.min(1, v)));
    const a = analyzeVoice(loud, sr);
    expect(a.quality.ok).toBe(false);
    expect(a.quality.issues.map((i) => i.code)).toContain("clipped");
  });

  it("rejects recordings that are too short", () => {
    const a = analyzeVoice(sine(200, 1.5, sr), sr);
    expect(a.quality.ok).toBe(false);
    expect(a.quality.issues.map((i) => i.code)).toContain("too_short");
  });

  it("rejects noisy recordings using the room-noise sample", () => {
    const voice = addNoise(sine(200, 5, sr, 0.1), 0.03);
    const room = noise(1, sr, 0.03);
    const a = analyzeVoice(voice, sr, room);
    expect(a.quality.issues.map((i) => i.code)).toContain("noisy");
  });

  it("rejects pure noise (no steady voice)", () => {
    const a = analyzeVoice(noise(5, sr, 0.1), sr);
    expect(a.quality.ok).toBe(false);
  });

  it("accepts a clean, steady tone and returns features", () => {
    const voice = addNoise(sine(150, 10, sr, 0.3), 0.001);
    const a = analyzeVoice(voice, sr, noise(0.75, sr, 0.001));
    expect(a.quality.ok).toBe(true);
    expect(a.quality.rating).toBe("good");
    expect(a.features).not.toBeNull();
    expect(Math.abs(a.features!.f0MeanHz - 150)).toBeLessThan(1);
    expect(a.spectrum!.harmonics[0]).toBeCloseTo(a.features!.f0MeanHz, 1);
  });

  it("reports silent before clipped and keeps the fix text", () => {
    const r = assessQuality({ samples: new Float32Array(sr * 10), sampleRate: sr, voicedDurationSec: 0, voicedFraction: 0 });
    expect(r.issues[0]!.code).toBe("silent");
    expect(r.issues[0]!.fix.length).toBeGreaterThan(10);
  });
});

describe("spectrum", () => {
  it("FFT puts a bin-centred tone in the right bin", () => {
    const n = 1024;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * 32 * i) / n);
    fft(re, im);
    let best = 0;
    for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k]!, im[k]!) > Math.hypot(re[best]!, im[best]!)) best = k;
    expect(best).toBe(32);
  });

});
