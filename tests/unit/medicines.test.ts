import { describe, expect, it } from "vitest";
import { normalizeIngredients, toUsName } from "@/lib/openfda/synonyms";
import { quoteAppearsIn } from "@/lib/openfda/quote";
import { buildPairs, finalizePair } from "@/lib/medicines";
import { pickBestLabel, toDrugLabel } from "@/lib/openfda/client";
import type { PairAiResult } from "@/lib/gemini/schemas";

describe("synonym mapping", () => {
  it("maps international names to US names", () => {
    expect(toUsName("Paracetamol")).toBe("acetaminophen");
    expect(toUsName("salbutamol")).toBe("albuterol");
    expect(toUsName("Rifampicin")).toBe("rifampin");
    expect(toUsName("glibenclamide")).toBe("glyburide");
  });

  it("drops salts and strengths", () => {
    expect(toUsName("Warfarin Sodium")).toBe("warfarin");
    expect(toUsName("metformin hydrochloride 500 mg")).toBe("metformin");
    expect(toUsName("Amlodipine besylate")).toBe("amlodipine");
  });

  it("leaves US names alone", () => {
    expect(toUsName("ibuprofen")).toBe("ibuprofen");
  });

  it("splits combination products and removes duplicates", () => {
    expect(normalizeIngredients(["paracetamol + caffeine"])).toEqual(["acetaminophen", "caffeine"]);
    expect(normalizeIngredients(["Co-amoxiclav"])).toEqual(["amoxicillin", "clavulanate"]);
    expect(normalizeIngredients(["co-trimoxazole"])).toEqual(["sulfamethoxazole", "trimethoprim"]);
    expect(normalizeIngredients(["acetaminophen", "Paracetamol"])).toEqual(["acetaminophen"]);
  });
});

describe("quote verification", () => {
  const label = "7 DRUG INTERACTIONS  Acetaminophen, especially at doses above 2 g per day,\n may increase the INR and the risk of bleeding.";

  it("accepts an exact quote, ignoring case, spacing and end punctuation", () => {
    expect(quoteAppearsIn("acetaminophen, especially at doses above 2 g per day, may increase the INR", [label])).toBe(true);
    expect(quoteAppearsIn('"Acetaminophen, especially at doses above 2 g per day, may increase the INR and the risk of bleeding."', [label])).toBe(true);
  });

  it("accepts curly quotes and dashes as their plain forms", () => {
    expect(quoteAppearsIn("Don’t take with alcohol – risk of harm", ["Don't take with alcohol - risk of harm"])).toBe(true);
  });

  it("rejects quotes that are not in the label", () => {
    expect(quoteAppearsIn("Acetaminophen always doubles the INR", [label])).toBe(false);
    expect(quoteAppearsIn("Acetaminophen, especially at doses above 3 g per day", [label])).toBe(false);
  });

  it("rejects very short quotes that prove nothing", () => {
    expect(quoteAppearsIn("INR", [label])).toBe(false);
    expect(quoteAppearsIn("", [label])).toBe(false);
  });

  it("checks every piece of a quote joined with an ellipsis, in order", () => {
    expect(quoteAppearsIn("Acetaminophen, especially at doses ... the risk of bleeding", [label])).toBe(true);
    expect(quoteAppearsIn("the risk of bleeding ... Acetaminophen, especially at doses", [label])).toBe(false);
  });
});

describe("pairs and safety rules", () => {
  it("builds ingredient pairs only across different medicines", () => {
    const pairs = buildPairs([
      { name: "Panadol Extra", ingredients: ["paracetamol", "caffeine"] },
      { name: "Coumadin", ingredients: ["warfarin"] },
    ]);
    expect(pairs).toEqual([
      { a: "acetaminophen", b: "warfarin" },
      { a: "caffeine", b: "warfarin" },
    ]);
  });

  it("skips duplicate pairs and same-ingredient pairs", () => {
    const pairs = buildPairs([
      { name: "A", ingredients: ["paracetamol"] },
      { name: "B", ingredients: ["acetaminophen"] },
      { name: "C", ingredients: ["warfarin"] },
    ]);
    expect(pairs).toEqual([
      { a: "acetaminophen", b: "warfarin" },
    ]);
  });

  const warfarin = toDrugLabel("warfarin", {
    set_id: "abc",
    effective_time: "20240115",
    openfda: { generic_name: ["WARFARIN SODIUM"], brand_name: ["Coumadin"] },
    drug_interactions: ["Acetaminophen, especially at doses above 2 g per day, may increase the INR and the risk of bleeding."],
  });
  const acetaminophen = toDrugLabel("acetaminophen", {
    openfda: { generic_name: ["ACETAMINOPHEN"] },
    warnings: ["Liver warning: severe liver damage may occur."],
  });
  const pair = { a: "acetaminophen", b: "warfarin" };
  const base: PairAiResult = {
    status: "interaction_found",
    severity: "moderate",
    explanation: "The label mentions it.",
    evidenceQuote: "may increase the INR and the risk of bleeding",
    quoteFromIngredient: "warfarin",
    advice: "Talk to your pharmacist.",
  };

  it("keeps an interaction whose quote is in the label", () => {
    const r = finalizePair(pair, base, acetaminophen, warfarin);
    expect(r.status).toBe("interaction_found");
    expect(r.severity).toBe("moderate");
    expect(r.source).toContain("dailymed");
    expect(r.advice).toMatch(/pharmacist/);
  });

  it("downgrades an interaction whose quote is not in the label", () => {
    const r = finalizePair(pair, { ...base, evidenceQuote: "Warfarin and acetaminophen must never be combined." }, acetaminophen, warfarin);
    expect(r.status).toBe("insufficient_data");
    expect(r.severity).toBe("unknown");
    expect(r.evidenceQuote).toBe("");
  });

  it("never says 'safe' for none found and always advises a pharmacist", () => {
    const r = finalizePair(pair, { ...base, status: "none_found_in_labels", severity: "mild", explanation: "These are safe together.", evidenceQuote: "", advice: "It is safe." }, acetaminophen, warfarin);
    expect(r.explanation).toBe("No interaction found in the labels checked. This does not mean there is none.");
    expect(r.severity).toBe("unknown");
    expect(`${r.explanation} ${r.advice}`).not.toMatch(/\bsafe\b/i);
    expect(r.advice).toMatch(/doctor or pharmacist/);
  });

  it("removes 'safe' wording from an interaction explanation", () => {
    const r = finalizePair(pair, { ...base, explanation: "Usually safe but monitor INR." }, acetaminophen, warfarin);
    expect(r.explanation).not.toMatch(/\bsafe\b/i);
  });
});

describe("openFDA label choice", () => {
  it("prefers an exact single-ingredient label with interaction text", () => {
    const best = pickBestLabel("acetaminophen", [
      { openfda: { generic_name: ["ACETAMINOPHEN AND CODEINE PHOSPHATE"] }, warnings: ["x"] },
      { openfda: { generic_name: ["ACETAMINOPHEN"] }, warnings: ["y"], drug_interactions: ["z"] },
    ]);
    expect(best?.openfda?.generic_name?.[0]).toBe("ACETAMINOPHEN");
  });

  it("returns null when no label has the needed sections", () => {
    expect(pickBestLabel("x", [{ openfda: { generic_name: ["X"] } }])).toBeNull();
  });

  it("shortens very long sections", () => {
    const l = toDrugLabel("x", { openfda: { generic_name: ["X"] }, warnings: ["A sentence. ".repeat(2000)] });
    expect(l.sections.warnings!.length).toBeLessThan(6100);
    expect(l.text).toContain("## Warnings");
  });
});
