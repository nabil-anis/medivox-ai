/**
 * A synthetic, voice-like "aaah" for demo mode: a glottal-style pulse train at
 * about 180 Hz with small natural jitter and shimmer, filtered to sound vowel-like,
 * plus room noise. It lets people try the real on-device analysis without a microphone.
 */
export function makeSampleVoice(sampleRate: number, seconds = 10, seed = 7): { voice: Float32Array; noise: Float32Array } {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(rand(), 1e-12))) * Math.cos(2 * Math.PI * rand());
  const n = Math.round(seconds * sampleRate);
  const voice = new Float32Array(n);
  const f0 = 180;
  let i = 0;
  while (i < n) {
    const T = (1 / f0) * (1 + 0.006 * (2 * rand() - 1)); // ~0.3 % local jitter
    const A = 0.28 * (1 + 0.05 * (2 * rand() - 1)); // ~2.5 % local shimmer
    const len = Math.round(T * sampleRate);
    for (let k = 0; k < len && i < n; k++, i++) {
      const ph = (2 * Math.PI * k) / len;
      // Sum of harmonics with formant-like emphasis around 700 Hz and 1200 Hz ("aa").
      let v = 0;
      for (let h = 1; h <= 18; h++) {
        const f = h * f0;
        const formant = 1 / (1 + ((f - 700) / 250) ** 2) + 0.6 / (1 + ((f - 1200) / 300) ** 2) + 0.15;
        v += (Math.sin(h * ph - h * 0.3) * formant) / Math.sqrt(h);
      }
      const env = Math.min(1, i / (0.15 * sampleRate), (n - i) / (0.15 * sampleRate));
      voice[i] = A * 0.35 * v * env + 0.0015 * gauss();
    }
  }
  const noise = new Float32Array(Math.round(0.75 * sampleRate));
  for (let j = 0; j < noise.length; j++) noise[j] = 0.0015 * gauss();
  return { voice, noise };
}
