/** Synthetic test signals with known pitch, jitter and shimmer. */

/** Deterministic pseudo-random numbers in [0, 1) (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sine(freq: number, seconds: number, sampleRate: number, amplitude = 0.5): Float32Array {
  const n = Math.round(seconds * sampleRate);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  return x;
}

export function addNoise(x: Float32Array, noiseRms: number, seed = 7): Float32Array {
  const r = rng(seed);
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    // Box-Muller for Gaussian noise
    const u = Math.max(r(), 1e-12);
    const v = r();
    out[i] = x[i]! + noiseRms * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  return out;
}

export function noise(seconds: number, sampleRate: number, noiseRms: number, seed = 11): Float32Array {
  return addNoise(new Float32Array(Math.round(seconds * sampleRate)), noiseRms, seed);
}

/**
 * A tone whose cycle lengths and peak heights vary randomly by known amounts.
 * Each cycle has its positive peak exactly at the cycle start, and amplitude
 * only changes at zero crossings, so the signal stays continuous.
 * Returns the signal plus the true local jitter and shimmer of what was generated.
 */
export function perturbedTone(opts: {
  f0: number;
  seconds: number;
  sampleRate: number;
  jitterFraction: number; // e.g. 0.02 = periods vary uniformly by ±2 %
  shimmerFraction: number; // e.g. 0.1 = amplitudes vary uniformly by ±10 %
  amplitude?: number;
  seed?: number;
}): { signal: Float32Array; trueJitterPct: number; trueShimmerPct: number } {
  const { f0, seconds, sampleRate, jitterFraction, shimmerFraction } = opts;
  const amp0 = opts.amplitude ?? 0.5;
  const r = rng(opts.seed ?? 1);
  const T0 = 1 / f0;
  const periods: number[] = [];
  const amps: number[] = [];
  let total = 0;
  while (total < seconds + T0) {
    const T = T0 * (1 + jitterFraction * (2 * r() - 1));
    periods.push(T);
    amps.push(amp0 * (1 + shimmerFraction * (2 * r() - 1)));
    total += T;
  }
  amps.push(amp0);
  const n = Math.round(seconds * sampleRate);
  const x = new Float32Array(n);
  let cycle = 0;
  let cycleStart = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    while (t >= cycleStart + periods[cycle]!) {
      cycleStart += periods[cycle]!;
      cycle++;
    }
    const phase = (2 * Math.PI * (t - cycleStart)) / periods[cycle]!;
    // First quarter uses this cycle's amplitude; the negative lobe is smaller (like a real,
    // asymmetric glottal waveform); the last quarter rises to the next cycle's peak.
    // Amplitude only switches where cos() is zero, so the signal stays continuous.
    let a: number;
    if (phase < 0.5 * Math.PI) a = amps[cycle]!;
    else if (phase < 1.5 * Math.PI) a = 0.6 * amps[cycle]!;
    else a = amps[cycle + 1]!;
    x[i] = a * Math.cos(phase);
  }
  // True local jitter/shimmer of the generated cycles that fall inside the signal.
  const used = Math.max(2, cycle - 1);
  let pd = 0;
  let ps = 0;
  let ad = 0;
  let as = 0;
  for (let i = 1; i < used; i++) pd += Math.abs(periods[i]! - periods[i - 1]!);
  for (let i = 0; i < used; i++) ps += periods[i]!;
  for (let i = 1; i <= used; i++) ad += Math.abs(amps[i]! - amps[i - 1]!);
  for (let i = 0; i <= used; i++) as += amps[i]!;
  return {
    signal: x,
    trueJitterPct: (pd / (used - 1) / (ps / used)) * 100,
    trueShimmerPct: (ad / used / (as / (used + 1))) * 100,
  };
}
