// Streams the microphone to Noor: downsamples to 16 kHz mono and posts
// 16-bit PCM in ~32 ms chunks, plus the input level for the visual.
class LiveMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;
    this.acc = 0;
    this.n = 0;
    this.out = new Int16Array(512);
    this.len = 0;
    this.level = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    let sum = 0;
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i];
      sum += v * v;
      this.acc += v;
      this.n++;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const s = Math.max(-1, Math.min(1, this.acc / this.n));
        this.out[this.len++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        this.acc = 0;
        this.n = 0;
        if (this.len === this.out.length) {
          this.port.postMessage({ pcm: this.out.buffer.slice(0), level: this.level });
          this.len = 0;
        }
      }
    }
    this.level = Math.sqrt(sum / ch.length);
    return true;
  }
}
registerProcessor("medivox-live-mic", LiveMicProcessor);
