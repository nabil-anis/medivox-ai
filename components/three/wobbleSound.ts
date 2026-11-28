"use client";

/**
 * Builds a short voice-like tone with a chosen amount of jitter and shimmer,
 * so viewers can hear the difference. amount: 0 (steady) to 1 (very wobbly).
 */
export function wobbleParams(amount: number) {
  return { jitter: 0.03 * amount, shimmer: 0.25 * amount };
}

let ctx: AudioContext | null = null;
let current: AudioBufferSourceNode | null = null;

export function playWobble(amount: number, seconds = 1.6) {
  ctx ??= new AudioContext();
  const sr = ctx.sampleRate;
  const { jitter, shimmer } = wobbleParams(amount);
  const n = Math.round(seconds * sr);
  const buffer = ctx.createBuffer(1, n, sr);
  const out = buffer.getChannelData(0);
  const f0 = 140;
  let i = 0;
  let seed = 12345;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  while (i < n) {
    const T = (1 / f0) * (1 + jitter * (2 * rand() - 1));
    const A = 0.25 * (1 + shimmer * (2 * rand() - 1));
    const len = Math.round(T * sr);
    for (let k = 0; k < len && i < n; k++, i++) {
      const ph = (2 * Math.PI * k) / len;
      // A few harmonics with falling strength sound more like a voice than a pure tone.
      let v = 0;
      for (let h = 1; h <= 8; h++) v += Math.sin(h * ph) / h;
      // Fade in and out to avoid clicks.
      const env = Math.min(1, i / (0.05 * sr), (n - i) / (0.05 * sr));
      out[i] = A * v * 0.5 * env;
    }
  }
  current?.stop();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start();
  current = src;
}
