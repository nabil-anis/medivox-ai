/** Basic signal helpers used by the voice analysis. All pure functions. */

export function rms(x: ArrayLike<number>, start = 0, end = x.length): number {
  let sum = 0;
  for (let i = start; i < end; i++) sum += x[i]! * x[i]!;
  const n = end - start;
  return n > 0 ? Math.sqrt(sum / n) : 0;
}

export function toDb(amplitude: number): number {
  return 20 * Math.log10(Math.max(amplitude, 1e-9));
}

export function peakAbs(x: ArrayLike<number>): number {
  let m = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]!);
    if (a > m) m = a;
  }
  return m;
}

export function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN;
}

export function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) * (v - m), 0) / (values.length - 1));
}

export function removeDc(x: Float32Array): Float32Array {
  let m = 0;
  for (let i = 0; i < x.length; i++) m += x[i]!;
  m /= x.length || 1;
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i]! - m;
  return out;
}

/** Windowed-sinc low-pass FIR (Blackman window). cutoff is a fraction of the sample rate (0..0.5). */
export function lowPassKernel(cutoff: number, taps = 63): Float32Array {
  const k = new Float32Array(taps);
  const mid = (taps - 1) / 2;
  let sum = 0;
  for (let i = 0; i < taps; i++) {
    const n = i - mid;
    const sinc = n === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * n) / (Math.PI * n);
    const w = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (taps - 1));
    k[i] = sinc * w;
    sum += k[i]!;
  }
  for (let i = 0; i < taps; i++) k[i] = k[i]! / sum;
  return k;
}

/** Low-pass filter then keep every `factor`-th sample. */
export function decimate(x: Float32Array, factor: number): Float32Array {
  if (factor <= 1) return x;
  const kernel = lowPassKernel(0.45 / factor);
  const half = (kernel.length - 1) / 2;
  const outLen = Math.floor(x.length / factor);
  const out = new Float32Array(outLen);
  for (let o = 0; o < outLen; o++) {
    const c = o * factor;
    let acc = 0;
    for (let k = 0; k < kernel.length; k++) {
      const idx = c + k - half;
      if (idx >= 0 && idx < x.length) acc += x[idx]! * kernel[k]!;
    }
    out[o] = acc;
  }
  return out;
}

/** Resample by low-pass filtering and linear interpolation (good enough for speech at 16 kHz). */
export function resample(x: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return x;
  let src = x;
  if (toRate < fromRate) {
    const kernel = lowPassKernel((0.45 * toRate) / fromRate);
    const half = (kernel.length - 1) / 2;
    src = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      let acc = 0;
      for (let k = 0; k < kernel.length; k++) {
        const idx = i + k - half;
        if (idx >= 0 && idx < x.length) acc += x[idx]! * kernel[k]!;
      }
      src[i] = acc;
    }
  }
  const ratio = fromRate / toRate;
  const outLen = Math.floor(x.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const frac = pos - i0;
    const a = src[i0] ?? 0;
    const b = src[i0 + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** Vertex of the parabola through (−1,a), (0,b), (1,c): returns offset in [-0.5, 0.5] and the peak value. */
export function parabolicPeak(a: number, b: number, c: number): { offset: number; value: number } {
  const denom = a - 2 * b + c;
  if (denom === 0) return { offset: 0, value: b };
  let offset = (0.5 * (a - c)) / denom;
  if (offset > 0.5) offset = 0.5;
  if (offset < -0.5) offset = -0.5;
  return { offset, value: b - 0.25 * (a - c) * offset };
}
