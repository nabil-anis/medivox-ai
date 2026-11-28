"use client";

import type { Lang } from "./i18n";
import { prepareForSpeech } from "./pronunciation";

/** Read-aloud with the browser's built-in speech synthesis. Nothing is sent anywhere. */

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

function voicesNow(): SpeechSynthesisVoice[] {
  return speechSupported() ? window.speechSynthesis.getVoices() : [];
}

/** Voices load asynchronously in Chrome; wait briefly for them. */
export function loadVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const v = voicesNow();
    if (v.length || !speechSupported()) return resolve(v);
    const done = () => resolve(voicesNow());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

export function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  const want = lang === "ur" ? ["ur-PK", "ur-IN", "ur"] : ["en-GB", "en-US", "en-IN", "en"];
  for (const tag of want) {
    const v = voices.find((x) => x.lang.toLowerCase() === tag.toLowerCase()) ?? voices.find((x) => x.lang.toLowerCase().startsWith(tag.toLowerCase()));
    if (v) return v;
  }
  return null;
}

export type SpeakOutcome = "started" | "no-voice" | "unsupported";

export async function speak(text: string, lang: Lang, rate: number, onEnd?: () => void): Promise<SpeakOutcome> {
  if (!speechSupported()) return "unsupported";
  const voice = pickVoice(await loadVoices(), lang);
  if (!voice && lang === "ur") return "no-voice";
  window.speechSynthesis.cancel();
  // Long texts are split into sentences: some engines stop after ~15 seconds of one utterance.
  const chunks = prepareForSpeech(text, lang)
    .split(/(?<=[.!?۔؟])\s+/)
    .filter(Boolean);
  chunks.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = voice?.lang ?? (lang === "ur" ? "ur-PK" : "en-GB");
    if (voice) u.voice = voice;
    u.rate = rate;
    if (i === chunks.length - 1 && onEnd) {
      u.onend = onEnd;
      u.onerror = onEnd;
    }
    window.speechSynthesis.speak(u);
  });
  return "started";
}

/** Speak in any language by BCP-47 tag (e.g. "ar-SA"); used by the voice agent. */
export async function speakIn(text: string, tag: string, rate: number, onEnd?: () => void): Promise<SpeakOutcome> {
  if (!speechSupported()) return "unsupported";
  const base = tag.slice(0, 2).toLowerCase();
  const voices = await loadVoices();
  const voice = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase()) ?? voices.find((v) => v.lang.toLowerCase().startsWith(base)) ?? null;
  if (!voice && base !== "en") return "no-voice";
  window.speechSynthesis.cancel();
  const prepared = base === "ur" || base === "en" ? prepareForSpeech(text, base) : text.replace(/[*_`#>]/g, "");
  const chunks = prepared.split(/(?<=[.!?۔؟।])\s+/).filter(Boolean);
  chunks.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = voice?.lang ?? tag;
    if (voice) u.voice = voice;
    u.rate = rate;
    if (i === chunks.length - 1 && onEnd) {
      u.onend = onEnd;
      u.onerror = onEnd;
    }
    window.speechSynthesis.speak(u);
  });
  return "started";
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
