"use client";

import { AppError } from "../errors";

/**
 * Records mono PCM from the microphone with the Web Audio API.
 * Echo cancellation, noise suppression and auto gain are turned off
 * because they change exactly the things we want to measure.
 */
export interface RecorderHandle {
  sampleRate: number;
  analyser: AnalyserNode;
  /** Samples captured so far (copied). */
  snapshot(): Float32Array;
  /** Number of samples captured so far. */
  length(): number;
  stop(): Float32Array;
}

/**
 * @param opts.speech true for the voice agent: the browser's echo cancellation and noise
 * suppression help speech recognition. Voice screening leaves them off (they distort measurements).
 */
export async function startRecorder(opts: { speech?: boolean } = {}): Promise<RecorderHandle> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new AppError("no_microphone", 0, "This browser cannot record audio. Please use a recent version of Chrome or Edge.");
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: !!opts.speech,
        noiseSuppression: !!opts.speech,
        autoGainControl: !!opts.speech,
        channelCount: 1,
      },
      video: false,
    });
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") throw new AppError("permission_denied", 0);
    if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") {
      throw new AppError("no_microphone", 0);
    }
    throw new AppError("no_microphone", 0);
  }

  const ctx = new AudioContext();
  if (ctx.state === "suspended") await ctx.resume();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const chunks: Float32Array[] = [];
  let total = 0;

  await ctx.audioWorklet.addModule("/recorder-worklet.js");
  const node = new AudioWorkletNode(ctx, "vitacheck-recorder", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    chunks.push(e.data);
    total += e.data.length;
  };
  source.connect(node);

  const join = () => {
    const out = new Float32Array(total);
    let o = 0;
    for (const c of chunks) {
      out.set(c, o);
      o += c.length;
    }
    return out;
  };

  let stopped = false;
  return {
    sampleRate: ctx.sampleRate,
    analyser,
    snapshot: join,
    length: () => total,
    stop() {
      if (!stopped) {
        stopped = true;
        node.port.onmessage = null;
        try {
          source.disconnect();
          node.disconnect();
        } catch {
          // already disconnected
        }
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      }
      return join();
    },
  };
}
