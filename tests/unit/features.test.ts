import { describe, expect, it } from "vitest";
import { buildCsp } from "@/proxy";
import { DICTS, translate } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { ur } from "@/lib/i18n/ur";
import { validateImage } from "@/lib/identify";
import { finalizeFoodNotes } from "@/lib/medicines";
import { toDrugLabel } from "@/lib/openfda/client";
import { guessIngredients } from "@/lib/openfda/brands";
import { DRUG_NAMES_UR, prepareForSpeech } from "@/lib/pronunciation";
import { finalizeShareCard } from "@/lib/shareCard";
import { containsDiagnosisLanguage, containsSafeClaim, detectEmergency, emergencyMessage, stripDiagnosisSentences } from "@/lib/safety";
import { detectTrends } from "@/lib/trends";
import { makeSampleVoice } from "@/lib/sampleVoice";
import { analyzeVoice } from "@/lib/audio/analyze";
import { identifyRequestSchema, voiceRequestSchema } from "@/lib/gemini/schemas";
import type { VoiceFeatures } from "@/lib/gemini/schemas";

const DAY = 86_400_000;
function f(jitter: number, shimmer = 2.5, hnr = 22, f0sd = 2): VoiceFeatures {
  return { sampleRate: 48000, durationSec: 10, voicedDurationSec: 9.5, f0MeanHz: 200, f0SdHz: f0sd, f0MinHz: 195, f0MaxHz: 205, jitterLocalPct: jitter, shimmerLocalPct: shimmer, hnrDb: hnr, rmsDbfs: -20, peakDbfs: -8, snrDb: 40, periodsUsed: 1900 };
}

describe("i18n", () => {
  it("Urdu has every English key and no empty strings", () => {
    expect(Object.keys(ur).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(ur)) expect(v.trim(), k).not.toBe("");
  });

  it("keeps the same {placeholders} in both languages", () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(ph(DICTS.ur[k]), k).toEqual(ph(DICTS.en[k]));
  });

  it("fills placeholders", () => {
    expect(translate("en", "med.added", { n: 2, max: 6 })).toBe("2/6 added.");
    expect(translate("ur", "med.added", { n: 2, max: 6 })).toContain("2/6");
  });
});

describe("voice trend alerts", () => {
  const at = (d: number) => 1_700_000_000_000 + d * DAY;

  it("needs at least three sessions", () => {
    expect(detectTrends([{ createdAt: at(0), features: f(0.4) }, { createdAt: at(30), features: f(1.5) }])).toEqual([]);
  });

  it("flags a steady drift over several weeks", () => {
    const pts = [0.42, 0.44, 0.43, 0.6, 0.8, 1.05].map((j, i) => ({ createdAt: at(i * 8), features: f(j) }));
    const alerts = detectTrends(pts);
    expect(alerts.map((a) => a.metric)).toEqual(["jitter"]);
    expect(alerts[0]!.direction).toBe("up");
    expect(alerts[0]!.days).toBeGreaterThanOrEqual(14);
  });

  it("ignores drift over just a few days, noise, and one-off spikes", () => {
    const quick = [0.4, 0.6, 0.8, 1.0].map((j, i) => ({ createdAt: at(i), features: f(j) }));
    expect(detectTrends(quick)).toEqual([]);
    const noisy = [0.4, 0.5, 0.42, 0.48, 0.41].map((j, i) => ({ createdAt: at(i * 7), features: f(j) }));
    expect(detectTrends(noisy)).toEqual([]);
    const spike = [0.4, 0.42, 0.41, 1.2, 0.43].map((j, i) => ({ createdAt: at(i * 7), features: f(j) }));
    expect(detectTrends(spike)).toEqual([]);
  });

  it("treats falling HNR as the drift direction for HNR", () => {
    const pts = [22, 22.2, 21.9, 20.5, 19, 17.8].map((h, i) => ({ createdAt: at(i * 7), features: f(0.4, 2.5, h) }));
    expect(detectTrends(pts).map((a) => a.metric)).toEqual(["hnr"]);
  });

  it("the demo history shows the jitter alert", async () => {
    const { makeDemoProfile } = await import("@/lib/demo");
    expect(detectTrends(makeDemoProfile("en").voiceSessions).map((a) => a.metric)).toContain("jitter");
  });
});

describe("read-aloud pronunciation", () => {
  it("spells drug names in Urdu script for Urdu voices", () => {
    const out = prepareForSpeech("warfarin اور acetaminophen کا لیبل", "ur");
    expect(out).toContain(DRUG_NAMES_UR.warfarin);
    expect(out).toContain(DRUG_NAMES_UR.acetaminophen);
    expect(out).not.toMatch(/[a-z]{4,}/i);
  });

  it("speaks units and abbreviations in full", () => {
    expect(prepareForSpeech("Take 500 mg. Jitter 0.4 % and HNR 21 dB, INR up.", "en")).toBe("Take 500 milligrams. Jitter 0.4 percent and H N R 21 decibels, I N R up.");
    expect(prepareForSpeech("500 mg", "ur")).toBe("500 ملی گرام");
  });

  it("removes Markdown and links", () => {
    expect(prepareForSpeech("**Jitter** is [here](https://x.y)", "en")).toBe("Jitter is here");
  });

  it("has a pronunciation for every common sample medicine", () => {
    for (const name of ["acetaminophen", "paracetamol", "warfarin", "ibuprofen", "amoxicillin", "aspirin", "metformin"]) expect(DRUG_NAMES_UR[name]).toBeTruthy();
  });
});

describe("photo and request checks", () => {
  const jpeg = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, ...new Array(80).fill(65)));
  const png = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(80).fill(65)));

  it("accepts real JPEG/PNG bytes and rejects a mismatched type", () => {
    expect(() => validateImage("image/jpeg", jpeg)).not.toThrow();
    expect(() => validateImage("image/png", png)).not.toThrow();
    expect(() => validateImage("image/png", jpeg)).toThrow();
    expect(() => validateImage("image/webp", btoa("<svg onload=alert(1)>".padEnd(90, " ")))).toThrow();
  });

  it("only allows JPEG, PNG and WebP, within the size limit", () => {
    expect(identifyRequestSchema.safeParse({ image: { mimeType: "image/svg+xml", data: jpeg } }).success).toBe(false);
    expect(identifyRequestSchema.safeParse({ image: { mimeType: "image/jpeg", data: "A".repeat(2_000_001) } }).success).toBe(false);
    expect(identifyRequestSchema.safeParse({ image: { mimeType: "image/jpeg", data: jpeg } }).success).toBe(true);
  });

  it("voice requests can never carry audio", () => {
    const base = { features: f(0.4), quality: "good" };
    expect(voiceRequestSchema.safeParse(base).success).toBe(true);
    expect(voiceRequestSchema.safeParse({ ...base, audioWavBase64: "UklGRg==" }).success).toBe(false);
  });

  it("guesses ingredients for common brands when offline", () => {
    expect(guessIngredients("Panadol")).toEqual(["acetaminophen"]);
    expect(guessIngredients("Augmentin 625mg")).toEqual(["amoxicillin", "clavulanate"]);
    expect(guessIngredients("rifampicin")).toEqual(["rifampin"]);
  });
});

describe("food notes and the pharmacist card", () => {
  const label = toDrugLabel("acetaminophen", {
    openfda: { generic_name: ["ACETAMINOPHEN"] },
    warnings: ["Liver warning: severe liver damage may occur if you take 3 or more alcoholic drinks every day while using this product."],
  });

  it("keeps food notes only when the quote is really in that label", () => {
    const notes = finalizeFoodNotes(label, [
      { topic: "alcohol", note: "The label warns about alcohol.", evidenceQuote: "3 or more alcoholic drinks every day" },
      { topic: "food", note: "Invented.", evidenceQuote: "take with grapefruit juice every morning" },
      { topic: "alcohol", note: "Alcohol is safe in moderation.", evidenceQuote: "3 or more alcoholic drinks every day" },
    ]);
    expect(notes).toHaveLength(1);
    expect(notes[0]!.source).toContain("openFDA");
  });

  it("card keeps questions only, and never 'safe' or instructions", () => {
    const card = finalizeShareCard({
      headline: "One interaction was mentioned.",
      questions: ["Should my INR be checked more often?", "Stop taking warfarin now.", "Is it safe to take both?", "Which warning signs matter?", "کیا خوراک کا وقت الگ رکھنا چاہیے؟"],
    });
    expect(card.questions).toEqual(["Should my INR be checked more often?", "Which warning signs matter?", "کیا خوراک کا وقت الگ رکھنا چاہیے؟"]);
    expect(finalizeShareCard({ headline: "These are safe together.", questions: ["A?", "B?", "C?"] }).headline).toBe("");
  });
});

describe("Urdu safety rules", () => {
  it("detects emergencies written in Urdu and answers in Urdu first", () => {
    expect(detectEmergency("مجھے سینے میں درد ہے")).toBe(true);
    expect(detectEmergency("سانس لینے میں دشواری ہو رہی ہے")).toBe(true);
    expect(detectEmergency("جِٹر کیا ہے؟")).toBe(false);
    expect(emergencyMessage("ur")).toContain("1122");
  });

  it("removes Urdu disease names but keeps the disclaimer", () => {
    expect(containsDiagnosisLanguage("یہ پارکنسن کی علامت ہو سکتی ہے۔")).toBe(true);
    expect(containsDiagnosisLanguage("یہ تشخیص نہیں ہے۔")).toBe(false);
    expect(stripDiagnosisSentences("آپ کی آواز مستحکم ہے۔ یہ کینسر ہو سکتا ہے۔")).toBe("آپ کی آواز مستحکم ہے۔");
  });

  it("treats the Urdu word for safe as a safe-claim", () => {
    expect(containsSafeClaim("یہ دوائیں ایک ساتھ محفوظ ہیں")).toBe(true);
  });
});

describe("security headers", () => {
  it("builds a strict CSP with the nonce and no unsafe-eval in production", () => {
    const csp = buildCsp("abc123", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    // JS eval stays blocked; only WebAssembly compilation (3D model decoder) is allowed.
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("'wasm-unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(buildCsp("x", true)).toContain("'unsafe-eval'");
  });
});

describe("demo sample voice", () => {
  it("is analysed on the device and passes the quality checks", () => {
    const { voice, noise } = makeSampleVoice(48000, 10);
    const a = analyzeVoice(voice, 48000, noise);
    expect(a.quality.ok).toBe(true);
    expect(Math.abs(a.features!.f0MeanHz - 180)).toBeLessThan(2);
    expect(a.features!.jitterLocalPct).toBeGreaterThan(0.05);
    expect(a.features!.jitterLocalPct).toBeLessThan(1.5);
  });
});

describe("Gemini configuration", () => {
  it("needs only the API key; the model defaults when GEMINI_MODEL is not set", async () => {
    const { getGeminiConfig, DEFAULT_GEMINI_MODEL } = await import("@/lib/config");
    const saved = { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL };
    try {
      delete process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_MODEL;
      expect(getGeminiConfig()).toBeNull();
      process.env.GEMINI_API_KEY = "k";
      expect(getGeminiConfig()?.model).toBe(DEFAULT_GEMINI_MODEL);
      process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
      expect(getGeminiConfig()?.model).toBe("gemini-3.5-flash-lite");
    } finally {
      if (saved.key === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = saved.key;
      if (saved.model === undefined) delete process.env.GEMINI_MODEL;
      else process.env.GEMINI_MODEL = saved.model;
    }
  });
});
