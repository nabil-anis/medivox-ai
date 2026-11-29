import { BRANDS } from "../openfda/brands";
import { INTERNATIONAL_TO_US, normalizeIngredients } from "../openfda/synonyms";
import type { LabelsResponse } from "./shared";

/** Common names as speech recognition writes them in Urdu script. */
const URDU_SCRIPT: Record<string, string> = {
  پیناڈول: "panadol",
  پینادول: "panadol",
  پیراسیٹامول: "paracetamol",
  بروفین: "brufen",
  بروفن: "brufen",
  آئبوپروفین: "ibuprofen",
  آئیبوپروفین: "ibuprofen",
  ڈسپرین: "disprin",
  اسپرین: "aspirin",
  وارفرین: "warfarin",
  اگمنٹن: "augmentin",
  ایموکسیل: "amoxil",
  اموکسیسلین: "amoxicillin",
  پونسٹان: "ponstan",
  فلیجل: "flagyl",
  میٹفارمن: "metformin",
  ریزک: "risek",
  اومیپرازول: "omeprazole",
  کلوپیڈوگریل: "clopidogrel",
  لوسارٹن: "losartan",
  ایٹوروسٹیٹن: "atorvastatin",
};

const GENERICS = new Set<string>([...Object.values(BRANDS).flat(), ...Object.keys(INTERNATIONAL_TO_US), ...Object.values(INTERNATIONAL_TO_US)].map((s) => s.toLowerCase()));

/** Medicine names (as US generics) spotted in what the user is saying, for prefetching labels. */
export function spotMedicines(text: string): string[] {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  const found: string[] = [];
  for (const raw of words) {
    const w = URDU_SCRIPT[raw] ?? raw;
    if (BRANDS[w]) found.push(...BRANDS[w]);
    else if (GENERICS.has(w)) found.push(w);
  }
  return normalizeIngredients(found);
}

export const labelsKey = (generics: string[]) => normalizeIngredients(generics).sort().join("|");

/** Starts label lookups early (while the user is still talking) so the tool answer is instant. */
export class LabelPrefetcher {
  private cache = new Map<string, Promise<LabelsResponse>>();

  fetch(generics: string[]): Promise<LabelsResponse> {
    const key = labelsKey(generics);
    let p = this.cache.get(key);
    if (!p) {
      p = fetch("/api/labels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ medicines: normalizeIngredients(generics).slice(0, 6) }) }).then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        return (await r.json()) as LabelsResponse;
      });
      p.catch(() => this.cache.delete(key));
      this.cache.set(key, p);
    }
    return p;
  }

  /** Called with the growing transcript of the user's turn. */
  observe(transcript: string) {
    const meds = spotMedicines(transcript);
    if (meds.length >= 2) void this.fetch(meds).catch(() => {});
  }
}
