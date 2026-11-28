import { describe, expect, it } from "vitest";
import {
  chatRequestSchema,
  checkRequestSchema,
  pairResultSchema,
  resolveRequestSchema,
  voiceAiResultSchema,
  voiceRequestSchema,
} from "@/lib/gemini/schemas";
import { toGeminiJsonSchema } from "@/lib/gemini/client";
import { pairAiResultSchema } from "@/lib/gemini/schemas";

const features = {
  sampleRate: 48000,
  durationSec: 5,
  voicedDurationSec: 4.8,
  f0MeanHz: 150,
  f0SdHz: 1.2,
  f0MinHz: 147,
  f0MaxHz: 153,
  jitterLocalPct: 0.5,
  shimmerLocalPct: 2.1,
  hnrDb: 21,
  rmsDbfs: -20,
  peakDbfs: -8,
  snrDb: 40,
  periodsUsed: 700,
};

describe("request schemas", () => {
  it("accepts a valid voice request and rejects bad numbers", () => {
    expect(voiceRequestSchema.safeParse({ features, quality: "good" }).success).toBe(true);
    expect(voiceRequestSchema.safeParse({ features: { ...features, f0MeanHz: Number.NaN }, quality: "good" }).success).toBe(false);
    expect(voiceRequestSchema.safeParse({ features: { ...features, jitterLocalPct: -1 }, quality: "good" }).success).toBe(false);
    expect(voiceRequestSchema.safeParse({ features, quality: "excellent" }).success).toBe(false);
  });

  it("rejects audio that is not base64 or too large", () => {
    expect(voiceRequestSchema.safeParse({ features, quality: "good", audioWavBase64: "not base64!" }).success).toBe(false);
    expect(voiceRequestSchema.safeParse({ features, quality: "good", audioWavBase64: "A".repeat(800_000) }).success).toBe(false);
  });

  it("limits medicines to 2-6 unique names", () => {
    expect(resolveRequestSchema.safeParse({ names: ["Panadol"] }).success).toBe(false);
    expect(resolveRequestSchema.safeParse({ names: ["a", "b", "c", "d", "e", "f", "g"] }).success).toBe(false);
    expect(resolveRequestSchema.safeParse({ names: ["Panadol", "panadol"] }).success).toBe(false);
    expect(resolveRequestSchema.safeParse({ names: ["Panadol", "<script>"] }).success).toBe(false);
    expect(resolveRequestSchema.safeParse({ names: ["Panadol Extra", "Augmentin 625mg"] }).success).toBe(true);
  });

  it("requires at least one ingredient per medicine in a check", () => {
    expect(checkRequestSchema.safeParse({ medicines: [{ name: "A", ingredients: [] }, { name: "B", ingredients: ["warfarin"] }] }).success).toBe(false);
    expect(checkRequestSchema.safeParse({ medicines: [{ name: "A", ingredients: ["aspirin"] }, { name: "B", ingredients: ["warfarin"] }] }).success).toBe(true);
  });

  it("limits chat message length and requires the last turn from the user", () => {
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", content: "hi" }] }).success).toBe(true);
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", content: "x".repeat(2001) }] }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ messages: [{ role: "assistant", content: "hi" }] }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ messages: [] }).success).toBe(false);
  });
});

describe("AI response schemas", () => {
  const voice = {
    summary: "Steady voice.",
    observations: [{ feature: "Jitter (local)", value: "0.5 %", meaning: "Small timing wobble." }],
    recordingQuality: "good",
    suggestedNextSteps: ["Repeat later."],
    disclaimer: "Educational only.",
  };

  it("accepts a valid voice result", () => {
    expect(voiceAiResultSchema.safeParse(voice).success).toBe(true);
  });

  it("rejects invented features, wrong quality values and missing fields", () => {
    expect(voiceAiResultSchema.safeParse({ ...voice, observations: [{ feature: "Tremor index", value: "3", meaning: "x" }] }).success).toBe(false);
    expect(voiceAiResultSchema.safeParse({ ...voice, recordingQuality: "great" }).success).toBe(false);
    const { disclaimer: _d, ...noDisclaimer } = voice;
    void _d;
    expect(voiceAiResultSchema.safeParse(noDisclaimer).success).toBe(false);
  });

  it("validates pair results against the spec shape", () => {
    const pair = {
      pair: ["warfarin", "aspirin"],
      status: "interaction_found",
      severity: "severe",
      explanation: "x",
      evidenceQuote: "y",
      source: "z",
      advice: "Ask a pharmacist.",
    };
    expect(pairResultSchema.safeParse(pair).success).toBe(true);
    expect(pairResultSchema.safeParse({ ...pair, status: "safe" }).success).toBe(false);
    expect(pairResultSchema.safeParse({ ...pair, severity: "high" }).success).toBe(false);
    expect(pairResultSchema.safeParse({ ...pair, pair: ["warfarin"] }).success).toBe(false);
  });

  it("produces a JSON schema for Gemini without unsupported keywords", () => {
    const js = JSON.stringify(toGeminiJsonSchema(pairAiResultSchema));
    expect(js).not.toContain("$schema");
    expect(js).toContain('"interaction_found"');
  });
});
