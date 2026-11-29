import "server-only";
import { LIMITS } from "./config";
import { generateJson } from "./gemini/client";
import { aiPairSystemPrompt, buildAiPairPrompt, buildFoodPrompt, buildPairPrompt, foodSystemPrompt, pairSystemPrompt } from "./gemini/prompts";
import { aiPairSchema } from "./gemini/schemas";
import {
  foodAiResultSchema,
  pairAiResultSchema,
  type FoodNote,
  type CheckRequest,
  type CheckResponse,
  type LabelSummary,
  type PairAiResult,
  type PairResult,
} from "./gemini/schemas";
import { lookupLabel, sectionTitles, type DrugLabel, type LabelLookup } from "./openfda/client";
import { quoteAppearsIn } from "./openfda/quote";
import { normalizeIngredients } from "./openfda/synonyms";
import { containsSafeClaim, mentionsProfessional, noneFoundText, pharmacistAdvice } from "./safety";

type Lang = "en" | "ur";

const TEXT = {
  quoteNotFound: {
    en: "The AI reported a possible interaction but its quote could not be found word for word in the label text, so the result was not trusted. Please check with a pharmacist.",
    ur: "AI نے ممکنہ تعامل بتایا لیکن اس کا اقتباس لیبل کے متن میں لفظ بہ لفظ نہیں ملا، اس لیے نتیجے پر بھروسہ نہیں کیا گیا۔ براہِ کرم فارماسسٹ سے پوچھیں۔",
  },
  mentioned: {
    en: "The label text mentions an interaction between these medicines. See the quote below.",
    ur: "لیبل کا متن ان دواؤں کے درمیان تعامل کا ذکر کرتا ہے۔ نیچے اقتباس دیکھیں۔",
  },
  unclear: { en: "The label text was not clear enough to decide.", ur: "لیبل کا متن فیصلہ کرنے کے لیے کافی واضح نہیں تھا۔" },
  unreachable: {
    en: (names: string) => `openFDA could not be reached for ${names}, so this pair could not be checked.`,
    ur: (names: string) => `${names} کے لیے openFDA تک رسائی نہیں ہو سکی، اس لیے یہ جوڑا جانچا نہیں جا سکا۔`,
  },
  noLabel: {
    en: (names: string) => `No openFDA label with interaction or warning text was found for ${names}, so this pair could not be checked.`,
    ur: (names: string) => `${names} کے لیے تعامل یا انتباہ والا کوئی openFDA لیبل نہیں ملا، اس لیے یہ جوڑا جانچا نہیں جا سکا۔`,
  },
} as const;

export interface IngredientPair {
  a: string;
  b: string;
}

/** All ingredient pairs that come from two different medicines, without duplicates. */
export function buildPairs(medicines: { name: string; ingredients: string[] }[]): IngredientPair[] {
  const normalized = medicines.map((m) => normalizeIngredients(m.ingredients));
  const seen = new Set<string>();
  const pairs: IngredientPair[] = [];
  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      for (const a of normalized[i]!) {
        for (const b of normalized[j]!) {
          if (a === b) continue;
          const key = [a, b].sort().join("|");
          if (seen.has(key)) continue;
          seen.add(key);
          pairs.push({ a, b });
        }
      }
    }
  }
  return pairs;
}

function sourceFor(labels: DrugLabel[]): string {
  return labels
    .map((l) => `openFDA drug label: ${l.title}${l.effectiveTime ? `, effective ${formatFdaDate(l.effectiveTime)}` : ""} (${l.url})`)
    .join("; ");
}

function formatFdaDate(d: string): string {
  return /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d;
}

function withPharmacistAdvice(advice: string, lang: Lang): string {
  const a = advice.trim();
  if (mentionsProfessional(a)) return a;
  return a ? `${a} ${pharmacistAdvice(lang)}` : pharmacistAdvice(lang);
}

export function insufficient(pair: IngredientPair, reason: string, labels: DrugLabel[], lang: Lang = "en"): PairResult {
  return {
    pair: [pair.a, pair.b],
    status: "insufficient_data",
    severity: "unknown",
    explanation: reason,
    evidenceQuote: "",
    source: labels.length ? sourceFor(labels) : "openFDA drug label (not available)",
    advice: pharmacistAdvice(lang),
  };
}

/**
 * Apply the safety rules from the spec to Gemini's pair answer:
 * - an interaction must have a quote that really appears in the fetched label text;
 * - never say "safe";
 * - always advise confirming with a doctor or pharmacist.
 */
export function finalizePair(pair: IngredientPair, ai: PairAiResult, la: DrugLabel, lb: DrugLabel, lang: Lang = "en"): PairResult {
  const source = sourceFor([la, lb]);
  if (ai.status === "interaction_found") {
    const verified = ai.evidenceQuote.trim() !== "" && quoteAppearsIn(ai.evidenceQuote, [la.text, lb.text]);
    if (!verified) {
      return {
        ...insufficient(pair, TEXT.quoteNotFound[lang], [la, lb], lang),
      };
    }
    const explanation = containsSafeClaim(ai.explanation) ? TEXT.mentioned[lang] : ai.explanation;
    return {
      pair: [pair.a, pair.b],
      status: "interaction_found",
      severity: ai.severity,
      explanation,
      evidenceQuote: ai.evidenceQuote.trim(),
      source,
      advice: withPharmacistAdvice(containsSafeClaim(ai.advice) ? "" : ai.advice, lang),
    };
  }
  if (ai.status === "none_found_in_labels") {
    return {
      pair: [pair.a, pair.b],
      status: "none_found_in_labels",
      severity: "unknown",
      // Fixed wording so the result can never read as "safe".
      explanation: noneFoundText(lang),
      evidenceQuote: "",
      source,
      advice: pharmacistAdvice(lang),
    };
  }
  return insufficient(pair, containsSafeClaim(ai.explanation) ? TEXT.unclear[lang] : ai.explanation, [la, lb], lang);
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  });
  await Promise.all(workers);
  return results;
}

function summarizeLabel(l: LabelLookup): LabelSummary {
  if (l.found) return { ingredient: l.ingredient, found: true, title: l.title, url: l.url, sections: sectionTitles(l) };
  return {
    ingredient: l.ingredient,
    found: false,
    sections: [],
    error: l.reason === "error" ? "openFDA could not be reached" : "No label found in openFDA",
  };
}

/**
 * Food, drink and supplement notes for one ingredient, from its own label only.
 * A note is kept only if its quote really appears in that label.
 */
export function finalizeFoodNotes(label: DrugLabel, notes: { topic: FoodNote["topic"]; note: string; evidenceQuote: string }[]): FoodNote[] {
  const source = sourceFor([label]);
  return notes
    .filter((n) => quoteAppearsIn(n.evidenceQuote, [label.text]) && !containsSafeClaim(n.note))
    .map((n) => ({ ingredient: label.ingredient, topic: n.topic, note: n.note, evidenceQuote: n.evidenceQuote.trim(), source }));
}

async function aiPair(pair: IngredientPair, missing: string, labels: DrugLabel[], lang: Lang): Promise<PairResult> {
  const ai = await generateJson({ system: aiPairSystemPrompt(lang), parts: [{ text: buildAiPairPrompt(pair.a, pair.b) }], schema: aiPairSchema, temperature: 0 });
  if (ai.verdict === "unsure") throw new Error("unsure");
  const caution = ai.verdict === "avoid_or_caution";
  const clean = (t: string) => (containsSafeClaim(t) ? "" : t);
  const explanation = clean(ai.explanation);
  if (!explanation) throw new Error("unsafe wording");
  return {
    pair: [pair.a, pair.b],
    status: caution ? "interaction_found" : "none_found_in_labels",
    severity: caution && ai.severity !== "unknown" ? ai.severity : "unknown",
    explanation,
    evidenceQuote: "",
    source: lang === "ur" ? `Gemini کی عمومی فارماسسٹ معلومات (${missing} کا FDA لیبل نہیں)` : `Gemini pharmacist knowledge (no FDA label for ${missing})`,
    advice: clean(ai.advice) || pharmacistAdvice(lang),
    basis: "ai",
  };
}

export async function checkMedicines(req: CheckRequest, opts: { foodNotes?: boolean } = {}): Promise<CheckResponse> {
  const lang: Lang = req.language ?? "en";
  const allPairs = buildPairs(req.medicines);
  const truncated = allPairs.length > LIMITS.maxPairs;
  const pairs = allPairs.slice(0, LIMITS.maxPairs);

  const ingredients = [...new Set(pairs.flatMap((p) => [p.a, p.b]))];
  const lookups = await mapLimit(ingredients, 4, lookupLabel);
  const byName = new Map(lookups.map((l) => [l.ingredient, l]));

  const results = await mapLimit(pairs, 3, async (pair): Promise<PairResult> => {
    const la = byName.get(pair.a);
    const lb = byName.get(pair.b);
    const found = [la, lb].filter((l): l is DrugLabel => !!l?.found);
    if (!la?.found || !lb?.found) {
      const missing = [la, lb].filter((l) => l && !l.found).map((l) => l!.ingredient);
      const failed = [la, lb].some((l) => l && !l.found && l.reason === "error");
      const names = missing.join(lang === "ur" ? " اور " : " and ");
      if (!failed) {
        // No FDA label (often a food, herb or local product): use Gemini's pharmacist knowledge, clearly marked.
        try {
          return await aiPair(pair, names, found, lang);
        } catch {
          /* fall through to "not enough data" */
        }
      }
      return insufficient(pair, failed ? TEXT.unreachable[lang](names) : TEXT.noLabel[lang](names), found, lang);
    }
    // AppErrors (bad key, rate limit, invalid AI output) bubble up to the route.
    const ai = await generateJson({
      system: pairSystemPrompt(lang),
      parts: [{ text: buildPairPrompt({ ingredient: la.ingredient, text: la.text }, { ingredient: lb.ingredient, text: lb.text }) }],
      schema: pairAiResultSchema,
      temperature: 0,
    });
    return finalizePair(pair, ai, la, lb, lang);
  });

  // Food / drink / supplement notes, one call per label found.
  const labelsFound = opts.foodNotes === false ? [] : lookups.filter((l): l is DrugLabel => l.found);
  const foodNotes = (
    await mapLimit(labelsFound, 3, async (label) => {
      try {
        const ai = await generateJson({
          system: foodSystemPrompt(lang),
          parts: [{ text: buildFoodPrompt(label.ingredient, label.text) }],
          schema: foodAiResultSchema,
          temperature: 0,
        });
        return finalizeFoodNotes(label, ai.notes);
      } catch {
        return []; // Notes are extra; a failure here should not hide the pair results.
      }
    })
  ).flat();

  return { pairs: results, foodNotes, labels: lookups.map(summarizeLabel), truncated };
}
