"use client";

import type { LiveServerMessage, Session } from "@google/genai";
import { detectEmergency } from "../safety";
import { LabelPrefetcher } from "./prefetch";
import { LIVE_TOOL_NAME, type LabelsResponse } from "./shared";

export type LiveStatus = "idle" | "connecting" | "listening" | "speaking" | "checking" | "error";
export type LiveErrorCode = "mic" | "network" | "token" | "closed" | "unsupported";

export interface Caption {
  id: number;
  role: "user" | "noor";
  text: string;
  final: boolean;
}

export interface LiveCallbacks {
  onStatus: (s: LiveStatus) => void;
  onCaption: (c: Caption) => void;
  onLabels: (r: LabelsResponse | null, names: string[]) => void;
  onEmergency: () => void;
  onError: (code: LiveErrorCode, detail?: string) => void;
}

export interface LiveStartOptions {
  language: "en" | "ur";
  ageGroup?: string;
  medicines?: string[];
}

function base64FromBuffer(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function pcm16ToFloat(b64: string): Float32Array {
  const bin = atob(b64);
  const n = bin.length >> 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
    if (v >= 0x8000) v -= 0x10000;
    out[i] = v / 0x8000;
  }
  return out;
}

/**
 * One real-time voice conversation with Noor (Gemini Live). Audio streams both
 * ways over one WebSocket: the user can talk over Noor (barge-in), captions
 * arrive as words are spoken, and medicine questions call an openFDA lookup.
 */
export class LiveConversation {
  private session: Session | null = null;
  private stream: MediaStream | null = null;
  private micCtx: AudioContext | null = null;
  private outCtx: AudioContext | null = null;
  private outAnalyser: AnalyserNode | null = null;
  private playing = new Set<AudioBufferSourceNode>();
  private nextTime = 0;
  private status: LiveStatus = "idle";
  private captionId = 0;
  private current: { user: Caption | null; noor: Caption | null } = { user: null, noor: null };
  private muted = false;
  private closedByUser = false;
  private emergencyRaised = false;
  private prefetch = new LabelPrefetcher();
  private setupDone = false;
  private triedBasic = false;
  private opts: LiveStartOptions | null = null;
  /** Increments per connection, so events from an earlier (closed) socket are ignored. */
  private gen = 0;
  inputLevel = 0;

  constructor(private cb: LiveCallbacks) {}

  private set(s: LiveStatus) {
    if (this.status === s) return;
    this.status = s;
    this.cb.onStatus(s);
  }

  get state() {
    return this.status;
  }

  /** Output level 0..1 for the visual (cheap: reads the analyser on demand). */
  outputLevel(): number {
    const a = this.outAnalyser;
    if (!a) return 0;
    const data = new Uint8Array(a.fftSize);
    a.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    return Math.sqrt(sum / data.length);
  }

  async start(opts: LiveStartOptions, basic = false): Promise<void> {
    if (this.status !== "idle" && this.status !== "error") return;
    this.opts = opts;
    this.setupDone = false;
    const gen = ++this.gen;
    const stale = () => gen !== this.gen;
    this.closedByUser = false;
    this.set("connecting");
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
      this.fail("unsupported");
      return;
    }

    // Ask for the mic and the token at the same time to save a round trip.
    const AC = window.AudioContext;
    this.outCtx = new AC({ sampleRate: 24000 });
    this.micCtx = new AC();
    void this.outCtx.resume();
    void this.micCtx.resume();

    const tokenP = fetch("/api/live-token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(basic ? { ...opts, basic: true } : opts),
    }).then(async (r) => {
      if (!r.ok) throw Object.assign(new Error("token"), { code: "token" as const });
      return (await r.json()) as { token: string; model: string; baseUrl?: string };
    });
    const sdkP = import("@google/genai");

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch {
      tokenP.catch(() => {});
      if (!stale()) this.fail("mic");
      return;
    }
    if (stale()) return;

    let token: { token: string; model: string; baseUrl?: string };
    let sdk: typeof import("@google/genai");
    try {
      [token, sdk] = await Promise.all([tokenP, sdkP]);
    } catch (e) {
      if (!stale()) this.fail((e as { code?: LiveErrorCode }).code === "token" ? "token" : "network");
      return;
    }
    if (stale() || !this.outCtx || !this.micCtx || !this.stream) return;

    this.outAnalyser = this.outCtx.createAnalyser();
    this.outAnalyser.fftSize = 512;
    this.outAnalyser.connect(this.outCtx.destination);

    try {
      const ai = new sdk.GoogleGenAI({ apiKey: token.token, httpOptions: { apiVersion: "v1alpha", ...(token.baseUrl ? { baseUrl: token.baseUrl } : {}) } });
      const session = await ai.live.connect({
        model: token.model,
        config: { responseModalities: [sdk.Modality.AUDIO] },
        callbacks: {
          onmessage: (m) => {
            if (!stale()) void this.onMessage(m);
          },
          // Before setup completes, let onclose decide (it may retry without the latency tuning).
          onerror: () => {
            if (stale()) return;
            if (!this.setupDone && !basic && !this.triedBasic) return;
            this.fail("network");
          },
          onclose: (e) => {
            if (stale() || this.closedByUser) return;
            // If the tuned setup is rejected before the session starts, retry once without it.
            if (!this.setupDone && !basic && !this.triedBasic && this.opts) {
              this.triedBasic = true;
              const o = this.opts;
              this.stop();
              this.closedByUser = false;
              void this.start(o, true);
              return;
            }
            this.fail("closed", e?.reason);
          },
        },
      });
      if (stale()) {
        session.close();
        return;
      }
      this.session = session;
    } catch (e) {
      if (!stale()) this.fail("network", e instanceof Error ? e.message : undefined);
      return;
    }
    if (stale() || !this.micCtx || !this.stream) return;

    try {
      await this.micCtx.audioWorklet.addModule("/live-worklet.js");
      if (stale() || !this.micCtx || !this.stream) return;
      const src = this.micCtx.createMediaStreamSource(this.stream);
      const node = new AudioWorkletNode(this.micCtx, "medivox-live-mic");
      const sink = this.micCtx.createGain();
      sink.gain.value = 0;
      src.connect(node);
      node.connect(sink);
      sink.connect(this.micCtx.destination);
      node.port.onmessage = (ev: MessageEvent<{ pcm: ArrayBuffer; level: number }>) => {
        this.inputLevel = ev.data.level;
        if (this.muted || !this.session) return;
        this.session.sendRealtimeInput({ audio: { data: base64FromBuffer(ev.data.pcm), mimeType: "audio/pcm;rate=16000" } });
      };
    } catch {
      if (!stale()) this.fail("unsupported");
      return;
    }
    if (!stale()) this.set("listening");
  }

  /** Type instead of speaking (same live session). */
  sendText(text: string) {
    const t = text.trim();
    if (!t || !this.session) return;
    this.caption("user", t, true);
    this.prefetch.observe(t);
    if (detectEmergency(t)) this.raiseEmergency();
    this.session.sendRealtimeInput({ text: t });
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.stream?.getAudioTracks().forEach((t) => (t.enabled = !m));
  }

  stop() {
    this.closedByUser = true;
    this.flushAudio();
    try {
      this.session?.close();
    } catch {
      /* already closed */
    }
    this.session = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.micCtx?.close().catch(() => {});
    void this.outCtx?.close().catch(() => {});
    this.micCtx = this.outCtx = null;
    this.outAnalyser = null;
    this.inputLevel = 0;
    this.current = { user: null, noor: null };
    this.set("idle");
  }

  private fail(code: LiveErrorCode, detail?: string) {
    if (this.status === "error" || this.closedByUser) return;
    this.stop();
    this.closedByUser = false;
    this.set("error");
    this.cb.onError(code, detail);
  }

  private raiseEmergency() {
    if (this.emergencyRaised) return;
    this.emergencyRaised = true;
    this.cb.onEmergency();
  }

  private caption(role: "user" | "noor", text: string, final = false) {
    let c = this.current[role];
    if (!c) {
      c = { id: ++this.captionId, role, text: "", final: false };
      this.current[role] = c;
      // A new user turn closes Noor's previous caption and vice versa.
      const other = role === "user" ? "noor" : "user";
      if (this.current[other]) {
        this.cb.onCaption({ ...this.current[other]!, final: true });
        this.current[other] = null;
      }
    }
    c.text += text;
    c.final = final;
    this.cb.onCaption({ ...c });
    if (final) this.current[role] = null;
  }

  private flushAudio() {
    for (const s of this.playing) {
      try {
        s.stop();
      } catch {
        /* not started */
      }
    }
    this.playing.clear();
    this.nextTime = 0;
  }

  private playChunk(b64: string) {
    const ctx = this.outCtx;
    if (!ctx || !this.outAnalyser) return;
    const samples = pcm16ToFloat(b64);
    if (!samples.length) return;
    const buf = ctx.createBuffer(1, samples.length, 24000);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.outAnalyser);
    const at = Math.max(ctx.currentTime + 0.02, this.nextTime);
    src.start(at);
    this.nextTime = at + buf.duration;
    this.playing.add(src);
    src.onended = () => {
      this.playing.delete(src);
      if (!this.playing.size && this.status === "speaking") this.set("listening");
    };
    this.set("speaking");
  }

  private async onMessage(m: LiveServerMessage) {
    if (m.setupComplete) this.setupDone = true;
    const sc = m.serverContent;
    if (sc) {
      if (sc.interrupted) {
        // The user started talking: stop Noor at once.
        this.flushAudio();
        if (this.current.noor) this.caption("noor", "", true);
        this.set("listening");
      }
      for (const part of sc.modelTurn?.parts ?? []) {
        if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/")) this.playChunk(part.inlineData.data);
      }
      if (sc.inputTranscription?.text) {
        this.caption("user", sc.inputTranscription.text);
        this.prefetch.observe(this.current.user?.text ?? sc.inputTranscription.text);
        if (detectEmergency(this.current.user?.text ?? sc.inputTranscription.text)) this.raiseEmergency();
      }
      if (sc.outputTranscription?.text) this.caption("noor", sc.outputTranscription.text);
      if (sc.turnComplete && this.current.noor) this.caption("noor", "", true);
    }

    for (const call of m.toolCall?.functionCalls ?? []) {
      if (call.name !== LIVE_TOOL_NAME) continue;
      const args = (call.args ?? {}) as { medicines?: unknown; spoken_names?: unknown };
      const meds = Array.isArray(args.medicines) ? args.medicines.filter((x): x is string => typeof x === "string").slice(0, 6) : [];
      const spoken = Array.isArray(args.spoken_names) ? args.spoken_names.filter((x): x is string => typeof x === "string") : meds;
      this.set("checking");
      let output: unknown;
      let result: LabelsResponse | null = null;
      try {
        // Usually already fetched while the user was speaking, so this resolves at once.
        result = await this.prefetch.fetch(meds);
        output = result;
      } catch {
        output = { error: "Label warnings are unavailable right now. Answer briefly from well-established pharmacist knowledge without inventing interactions, and suggest confirming with a pharmacist." };
      }
      this.cb.onLabels(result, spoken.length ? spoken : meds);
      this.session?.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response: { output } }] });
      if (this.status === "checking") this.set("listening");
    }
  }
}
