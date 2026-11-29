import "server-only";
import { lookupLabel, type DrugLabel, type LabelSection } from "../openfda/client";
import { BRANDS } from "../openfda/brands";
import { normalizeIngredients } from "../openfda/synonyms";
import type { LabelMention, LabelsResponse } from "./shared";

const SECTION_NAMES: Record<LabelSection, string> = {
  boxed_warning: "Boxed warning",
  contraindications: "Contraindications",
  drug_interactions: "Drug interactions",
  warnings: "Warnings",
  warnings_and_cautions: "Warnings and precautions",
};

/** Small cache so repeated questions in a conversation answer instantly. */
const cache = new Map<string, { at: number; value: Awaited<ReturnType<typeof lookupLabel>> }>();
const TTL = 6 * 60 * 60 * 1000;

async function cachedLookup(ingredient: string) {
  const hit = cache.get(ingredient);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = await lookupLabel(ingredient);
  if (value.found || value.reason === "not_found") {
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    cache.set(ingredient, { at: Date.now(), value });
  }
  return value;
}

/** Names a label might use for an ingredient: the US generic plus known brand names. */
function aliases(ingredient: string): string[] {
  const out = new Set([ingredient]);
  for (const [brand, ings] of Object.entries(BRANDS)) if (ings.includes(ingredient)) out.add(brand);
  if (ingredient === "acetaminophen") out.add("paracetamol");
  return [...out].filter((a) => a.length >= 4);
}

function sentencesMentioning(text: string, names: string[]): string[] {
  const sentences = text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-Z(])/);
  const res = names.map((n) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"));
  return sentences.filter((s) => res.some((r) => r.test(s))).map((s) => (s.length > 420 ? `${s.slice(0, 417)}...` : s));
}

/** Resolve names, fetch labels in parallel, and pull out the sentences where one label names another medicine. */
export async function findLabelMentions(inputs: string[]): Promise<LabelsResponse> {
  const ingredients = normalizeIngredients(inputs.flatMap((n) => BRANDS[n.trim().toLowerCase()] ?? [n])).slice(0, 8);
  const looked = await Promise.all(ingredients.map((i) => cachedLookup(i)));
  const found = looked.filter((l): l is DrugLabel => l.found);
  const mentions: LabelMention[] = [];
  const notMentioned: [string, string][] = [];

  for (let a = 0; a < ingredients.length; a++) {
    for (let b = a + 1; b < ingredients.length; b++) {
      const A = ingredients[a]!;
      const B = ingredients[b]!;
      let any = false;
      for (const [from, other] of [
        [A, B],
        [B, A],
      ] as const) {
        const label = found.find((l) => l.ingredient === from);
        if (!label) continue;
        for (const [section, text] of Object.entries(label.sections) as [LabelSection, string][]) {
          for (const quote of sentencesMentioning(text, aliases(other)).slice(0, 2)) {
            mentions.push({ label: from, mentions: other, section: SECTION_NAMES[section], quote });
            any = true;
          }
        }
      }
      const bothFound = found.some((l) => l.ingredient === A) && found.some((l) => l.ingredient === B);
      if (!any && bothFound) notMentioned.push([A, B]);
    }
  }

  return {
    labels: looked.map((l) => (l.found ? { medicine: l.ingredient, found: true, title: l.title, url: l.url } : { medicine: l.ingredient, found: false })),
    mentions: mentions.slice(0, 12),
    notMentioned,
  };
}
