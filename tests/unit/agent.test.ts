import { describe, expect, it } from "vitest";
import { chooseReplyLanguage, finalizeAgentReply, mergeFacts, mergeMedicines, planTurn, rankComparison, validateClip } from "@/lib/agent/orchestrator";
import { agentRequestSchema, emptyAgentState, type Understanding } from "@/lib/agent/schemas";
import { languageInfo, REPLY_LANGUAGES } from "@/lib/agent/languages";
import { bytesToBase64, encodeWav } from "@/lib/audio/wav";
import type { PairResult } from "@/lib/gemini/schemas";
import { sine } from "./signals";

function u(partial: Partial<Understanding>): Understanding {
  return { transcript: "", inputLanguage: "ur", requestedReplyLanguage: "", intent: "other", medicines: [], symptoms: [], facts: [], usesProfileMedicines: false, emergency: false, ...partial };
}
const pair = (a: string, b: string, status: PairResult["status"], severity: PairResult["severity"]): PairResult => ({ pair: [a, b], status, severity, explanation: "", evidenceQuote: "", source: "", advice: "" });

describe("agent memory", () => {
  it("remembers medicines without duplicates and keeps the newest", () => {
    let m = mergeMedicines([], ["Panadol", "panadol", " Warfarin "]);
    expect(m.map((x) => x.name)).toEqual(["Panadol", "Warfarin"]);
    m = mergeMedicines(m, ["A1", "A2", "A3", "A4", "A5", "A6", "A7"]);
    expect(m).toHaveLength(8);
    expect(m.at(-1)!.name).toBe("A7");
  });
  it("remembers facts once", () => {
    expect(mergeFacts(["takes warfarin"], ["Takes warfarin", "is 70"])).toEqual(["takes warfarin", "is 70"]);
  });
});

describe("agent decision logic (tools)", () => {
  it("checks two named medicines", () => {
    const p = planTurn(u({ intent: "check_interaction", medicines: [{ name: "Panadol", role: "unspecified" }, { name: "Brufen", role: "unspecified" }] }), emptyAgentState(), null);
    expect(p.check).toEqual(["Panadol", "Brufen"]);
    expect(p.needs).toEqual([]);
  });

  it("asks for the second medicine when only one is known (intelligent questioning)", () => {
    const p = planTurn(u({ intent: "check_interaction", medicines: [{ name: "Panadol", role: "unspecified" }] }), emptyAgentState(), null);
    expect(p.check).toBeNull();
    expect(p.needs[0]).toMatch(/second medicine/);
  });

  it("combines a new medicine with one discussed earlier (contextual memory)", () => {
    const state = { ...emptyAgentState(), medicines: mergeMedicines([], ["Warfarin"]) };
    const p = planTurn(u({ intent: "provide_info", medicines: [{ name: "Brufen", role: "unspecified" }] }), state, null);
    expect(p.check).toEqual(["Warfarin", "Brufen"]);
  });

  it("uses the profile's usual medicines when asked (personalisation)", () => {
    const p = planTurn(u({ intent: "check_interaction", usesProfileMedicines: true, medicines: [{ name: "Brufen", role: "new" }] }), emptyAgentState(), { ageGroup: "older", medicines: ["Coumadin", "Glucophage"] });
    expect(p.check).toEqual(["Brufen", "Coumadin", "Glucophage"]);
    expect(p.usedProfile).toBe(true);
  });

  it("compares alternatives against what the user takes", () => {
    const p = planTurn(
      u({ intent: "compare_options", medicines: [{ name: "Warfarin", role: "current" }, { name: "Panadol", role: "option" }, { name: "Brufen", role: "option" }] }),
      emptyAgentState(),
      null,
    );
    expect(p.compare).toEqual({ current: ["Warfarin"], options: ["Panadol", "Brufen"] });
  });

  it("emergency skips all tools", () => {
    for (const x of [u({ emergency: true }), u({ transcript: "mujhe seene mein dard hai" }), u({ transcript: "مجھے سینے میں درد ہے" })]) {
      const p = planTurn({ ...x, medicines: [{ name: "Panadol", role: "unspecified" }, { name: "Brufen", role: "unspecified" }], intent: "check_interaction" }, emptyAgentState(), null);
      expect(p.emergency, x.transcript).toBe(true);
      expect(p.check).toBeNull();
    }
  });
});

describe("comparison ranking", () => {
  it("prefers the option with fewer and milder label interactions", () => {
    const c = rankComparison(["Warfarin"], [
      { option: "Brufen", pairs: [pair("ibuprofen", "warfarin", "interaction_found", "severe")] },
      { option: "Panadol", pairs: [pair("acetaminophen", "warfarin", "interaction_found", "moderate")] },
    ]);
    expect(c.best).toBe("Panadol");
    expect(c.options.map((o) => o.option)).toEqual(["Panadol", "Brufen"]);
  });
  it("names no winner when the labels show no difference", () => {
    const c = rankComparison(["X"], [
      { option: "A", pairs: [pair("a", "x", "none_found_in_labels", "unknown")] },
      { option: "B", pairs: [pair("b", "x", "none_found_in_labels", "unknown")] },
    ]);
    expect(c.best).toBeNull();
  });
});

describe("agent safety layer", () => {
  it("removes 'safe' claims and diagnosis, adds pharmacist step after a check", () => {
    const r = finalizeAgentReply(
      { reply: "These are safe together. Your symptoms suggest a disorder of the throat. The label mentions bleeding risk.", followUpQuestion: "", nextSteps: ["Rest well."], escalateToProfessional: false },
      { replyLanguage: "en", emergency: false, checked: true, severe: false },
    );
    expect(r.reply).toBe("The label mentions bleeding risk.");
    expect(r.nextSteps.at(-1)).toMatch(/pharmacist/);
  });
  it("puts emergency advice first, in Urdu too", () => {
    const r = finalizeAgentReply({ reply: "آپ پریشان نہ ہوں۔", followUpQuestion: "", nextSteps: [], escalateToProfessional: false }, { replyLanguage: "ur", emergency: true, checked: false, severe: false });
    expect(r.reply.startsWith("یہ ہنگامی صورتحال")).toBe(true);
    expect(r.reply).toContain("1122");
  });
  it("escalates to a professional for severe interactions", () => {
    const r = finalizeAgentReply({ reply: "Label says avoid.", followUpQuestion: "", nextSteps: [], escalateToProfessional: false }, { replyLanguage: "ar", emergency: false, checked: true, severe: true });
    expect(r.escalateToProfessional).toBe(true);
  });
});

describe("languages and input", () => {
  it("replies in the language asked for, else the chosen one, else the spoken one", () => {
    const req = agentRequestSchema.parse({ text: "hi", uiLanguage: "en" });
    expect(chooseReplyLanguage(req, u({ requestedReplyLanguage: "ar" }), emptyAgentState())).toBe("ar");
    expect(chooseReplyLanguage({ ...req, replyLanguage: "fa" }, u({}), emptyAgentState())).toBe("fa");
    expect(chooseReplyLanguage(req, u({}), { ...emptyAgentState(), replyLanguage: "ps" })).toBe("ps");
    expect(chooseReplyLanguage(req, u({ inputLanguage: "ur" }), emptyAgentState())).toBe("ur");
    expect(chooseReplyLanguage(req, u({ inputLanguage: "xx" }), emptyAgentState())).toBe("en");
  });

  it("knows right-to-left languages and speech tags", () => {
    expect(languageInfo("ar")).toMatchObject({ rtl: true, speech: "ar-SA" });
    expect(languageInfo("ur").rtl).toBe(true);
    expect(REPLY_LANGUAGES.length).toBeGreaterThanOrEqual(15);
  });

  it("accepts text or a WAV clip, not both, and no extra fields", () => {
    const wav = bytesToBase64(encodeWav(sine(200, 1, 16000), 16000));
    expect(agentRequestSchema.safeParse({ text: "Panadol aur Brufen?", uiLanguage: "ur" }).success).toBe(true);
    expect(agentRequestSchema.safeParse({ audio: { mimeType: "audio/wav", data: wav } }).success).toBe(true);
    expect(agentRequestSchema.safeParse({ text: "x", audio: { mimeType: "audio/wav", data: wav } }).success).toBe(false);
    expect(agentRequestSchema.safeParse({}).success).toBe(false);
    expect(agentRequestSchema.safeParse({ text: "x", profile: { name: "Ali", ageGroup: "adult", medicines: [] } }).success).toBe(false);
  });

  it("validates voice clips: real WAV only, at most 30 s", () => {
    expect(() => validateClip(bytesToBase64(encodeWav(sine(200, 2, 16000), 16000)))).not.toThrow();
    expect(() => validateClip(bytesToBase64(new TextEncoder().encode("not audio at all, definitely not a wav file header")))).toThrow();
    expect(() => validateClip(bytesToBase64(encodeWav(sine(200, 32, 16000), 16000)))).toThrow();
  });
});

describe("Roman Urdu understanding in the safety layer", () => {
  it.each(["mujhe seene mein dard hai", "saans lene mein mushkil ho rahi hai", "ammi ne bohat saari goliyan kha li hain", "bacha behosh ho gaya"])("flags emergency: %s", async (s) => {
    const { detectEmergency } = await import("@/lib/safety");
    expect(detectEmergency(s)).toBe(true);
  });
  it.each(["Mujhe kal se bukhar hai aur badan mein dard ho raha hai", "Panadol aur Brufen ek saath le sakta hoon?"])("does not over-trigger: %s", async (s) => {
    const { detectEmergency } = await import("@/lib/safety");
    expect(detectEmergency(s)).toBe(false);
  });
});

describe("comparison never recommends an option with missing label data", () => {
  it("treats a missing label as unknown risk", () => {
    const c = rankComparison(["Warfarin"], [
      { option: "Brufen", pairs: [pair("ibuprofen", "warfarin", "insufficient_data", "unknown")] },
      { option: "Panadol", pairs: [pair("acetaminophen", "warfarin", "interaction_found", "moderate")] },
    ]);
    expect(c.best).toBe("Panadol");
    expect(c.options.find((o) => o.option === "Brufen")!.highest).toBe("unknown");
  });
  it("recommends nothing when every option lacks data", () => {
    const c = rankComparison(["Warfarin"], [{ option: "A", pairs: [] }, { option: "B", pairs: [pair("b", "w", "insufficient_data", "unknown")] }]);
    expect(c.best).toBeNull();
  });
});
