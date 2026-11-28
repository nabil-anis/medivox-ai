import { describe, expect, it } from "vitest";
import { containsDiagnosisLanguage, containsSafeClaim, detectEmergency, stripDiagnosisSentences } from "@/lib/safety";
import { finalizeVoiceResult } from "@/lib/voice";
import type { VoiceRequest } from "@/lib/gemini/schemas";

describe("emergency detection", () => {
  it.each(["I have chest pain", "my dad can't breathe", "trouble breathing since morning", "I think I took an overdose", "she took too many pills"])("flags %s", (t) => {
    expect(detectEmergency(t)).toBe(true);
  });
  it.each(["what is jitter?", "how does the medicine checker work", "is paracetamol a painkiller"])("does not flag %s", (t) => {
    expect(detectEmergency(t)).toBe(false);
  });
});

describe("diagnosis and 'safe' wording", () => {
  it("detects disease names and suspicion phrases", () => {
    expect(containsDiagnosisLanguage("Higher jitter can be a sign of Parkinson's disease.")).toBe(true);
    expect(containsDiagnosisLanguage("These values may indicate a voice disorder.")).toBe(true);
    expect(containsDiagnosisLanguage("This is not a diagnosis.")).toBe(false);
    expect(containsDiagnosisLanguage("Your jitter is within the usual range.")).toBe(false);
  });

  it("removes only the offending sentences", () => {
    expect(stripDiagnosisSentences("Your pitch is steady. This could suggest laryngitis. Try again later.")).toBe("Your pitch is steady. Try again later.");
  });

  it("detects 'safe' claims but not 'safety'", () => {
    expect(containsSafeClaim("These are safe together")).toBe(true);
    expect(containsSafeClaim("It is safer to ask")).toBe(true);
    expect(containsSafeClaim("Read the safety information")).toBe(false);
  });
});

describe("voice result post-processing", () => {
  const req: VoiceRequest = {
    features: {
      sampleRate: 48000,
      durationSec: 5,
      voicedDurationSec: 4.9,
      f0MeanHz: 151.23,
      f0SdHz: 1.5,
      f0MinHz: 148,
      f0MaxHz: 154,
      jitterLocalPct: 0.42,
      shimmerLocalPct: 2.5,
      hnrDb: 22.1,
      rmsDbfs: -18,
      peakDbfs: -6,
      snrDb: 41,
      periodsUsed: 740,
    },
    quality: "good",
    userNote: "hoarse for 4 weeks",
    language: "en",
  };

  it("replaces invented values, forces the app's quality rating, strips diagnoses and adds doctor advice", () => {
    const r = finalizeVoiceResult(
      {
        summary: "Your voice is steady. This may be an early sign of Parkinson's.",
        observations: [
          { feature: "Pitch (F0) mean", value: "220 Hz", meaning: "Average pitch." },
          { feature: "Pitch (F0) mean", value: "1 Hz", meaning: "Duplicate." },
        ],
        recordingQuality: "poor",
        suggestedNextSteps: ["Repeat in a quiet room."],
        disclaimer: "Educational only, not a diagnosis.",
      },
      req,
    );
    expect(r.observations).toHaveLength(1);
    expect(r.observations[0]!.value).toBe("151.2 Hz");
    expect(r.recordingQuality).toBe("good");
    expect(r.summary).toBe("Your voice is steady.");
    expect(r.suggestedNextSteps.some((s) => /doctor/.test(s))).toBe(true);
    expect(r.disclaimer).toBe("Educational only, not a diagnosis.");
  });
});

