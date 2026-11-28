/** In-place iterative radix-2 FFT. re and im must have a power-of-two length. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n & (n - 1)) throw new Error("FFT size must be a power of two");
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

export interface Spectrum {
  /** Frequency of each bin in Hz. */
  freqs: number[];
  /** Magnitude in dB relative to the strongest bin (0 dB = strongest). */
  db: number[];
  /** Harmonic frequencies k * F0 that fall inside the plotted range. */
  harmonics: number[];
}

/** Averaged (Welch) magnitude spectrum of the voiced part, up to maxHz. */
export function averageSpectrum(
  samples: Float32Array,
  sampleRate: number,
  range: { start: number; end: number },
  f0: number,
  maxHz = 4000,
): Spectrum {
  let size = 1;
  while (size * 2 <= Math.min(8192, Math.max(256, range.end - range.start))) size *= 2;
  const hann = new Float64Array(size);
  for (let i = 0; i < size; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  const bins = Math.min(size / 2, Math.floor((maxHz * size) / sampleRate));
  const power = new Float64Array(bins);
  const hop = size / 2;
  let count = 0;
  for (let s = range.start; s + size <= range.end && count < 16; s += hop) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) re[i] = samples[s + i]! * hann[i]!;
    fft(re, im);
    for (let k = 0; k < bins; k++) power[k] = power[k]! + re[k]! * re[k]! + im[k]! * im[k]!;
    count++;
  }
  const freqs: number[] = [];
  const db: number[] = [];
  let maxP = 0;
  for (let k = 0; k < bins; k++) maxP = Math.max(maxP, power[k]!);
  for (let k = 0; k < bins; k++) {
    freqs.push((k * sampleRate) / size);
    db.push(count && maxP > 0 ? Math.max(-90, 10 * Math.log10(power[k]! / maxP + 1e-12)) : -90);
  }
  const harmonics: number[] = [];
  if (Number.isFinite(f0) && f0 > 0) {
    for (let h = 1; h * f0 <= maxHz && h <= 25; h++) harmonics.push(h * f0);
  }
  return { freqs, db, harmonics };
}
