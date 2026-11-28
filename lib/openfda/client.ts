import "server-only";
import { z } from "zod";
import { getOpenFdaBaseUrl, LIMITS } from "../config";
import { fetchWithTimeout, HttpStatusError, isNetworkError, isTemporaryStatus, isTimeoutError, withRetry } from "../http";

const TIMEOUT_MS = 10_000;

/** The label sections the checker reads (spec section 6, step 4). */
export const LABEL_SECTIONS = ["boxed_warning", "contraindications", "drug_interactions", "warnings", "warnings_and_cautions"] as const;
export type LabelSection = (typeof LABEL_SECTIONS)[number];

const SECTION_TITLES: Record<LabelSection, string> = {
  boxed_warning: "Boxed warning",
  contraindications: "Contraindications",
  drug_interactions: "Drug interactions",
  warnings: "Warnings",
  warnings_and_cautions: "Warnings and precautions",
};

const textArray = z.array(z.string()).optional();

const labelResultSchema = z
  .object({
    set_id: z.string().optional(),
    id: z.string().optional(),
    effective_time: z.string().optional(),
    openfda: z
      .object({
        generic_name: textArray,
        brand_name: textArray,
        manufacturer_name: textArray,
        substance_name: textArray,
      })
      .partial()
      .optional(),
    boxed_warning: textArray,
    contraindications: textArray,
    drug_interactions: textArray,
    warnings: textArray,
    warnings_and_cautions: textArray,
  })
  .passthrough();

const labelResponseSchema = z.object({ results: z.array(labelResultSchema) });

type LabelResult = z.infer<typeof labelResultSchema>;

export interface DrugLabel {
  ingredient: string;
  found: true;
  title: string;
  url: string;
  setId?: string;
  effectiveTime?: string;
  /** Section name -> text (trimmed to a sensible size). */
  sections: Partial<Record<LabelSection, string>>;
  /** All section text joined, with headings, as sent to Gemini. */
  text: string;
}

export interface MissingLabel {
  ingredient: string;
  found: false;
  reason: "not_found" | "error";
}

export type LabelLookup = DrugLabel | MissingLabel;

function searchUrl(field: string, ingredient: string): string {
  // Quotes make it a phrase search; double quotes inside the name are removed.
  const term = `${field}:"${ingredient.replace(/"/g, "")}"`;
  return `${getOpenFdaBaseUrl()}/drug/label.json?search=${encodeURIComponent(term)}&limit=5`;
}

async function fetchResults(url: string): Promise<LabelResult[]> {
  return withRetry(
    async () => {
      const res = await fetchWithTimeout(url, { timeoutMs: TIMEOUT_MS, headers: { Accept: "application/json" }, cache: "no-store" });
      if (res.status === 404) return []; // openFDA answers 404 when nothing matches
      if (!res.ok) throw new HttpStatusError(res.status);
      const json: unknown = await res.json();
      const parsed = labelResponseSchema.safeParse(json);
      if (!parsed.success) throw new HttpStatusError(502, "Unexpected openFDA response");
      return parsed.data.results;
    },
    {
      retries: 1,
      shouldRetry: (err) =>
        (err instanceof HttpStatusError && isTemporaryStatus(err.status)) || isTimeoutError(err) || isNetworkError(err),
    },
  );
}

function sectionLength(r: LabelResult): number {
  return LABEL_SECTIONS.reduce((n, s) => n + (r[s]?.join(" ").length ?? 0), 0);
}

/** Prefer a single-ingredient label whose generic name matches exactly and that has interaction text. */
export function pickBestLabel(ingredient: string, results: LabelResult[]): LabelResult | null {
  const target = ingredient.toLowerCase();
  const scored = results
    .filter((r) => sectionLength(r) > 0)
    .map((r) => {
      const names = (r.openfda?.generic_name ?? []).map((n) => n.toLowerCase().trim());
      let score = 0;
      if (names.some((n) => n === target)) score += 4;
      else if (names.some((n) => n.startsWith(target + " "))) score += 2; // e.g. "warfarin sodium"
      if (r.drug_interactions?.length) score += 2;
      if (r.contraindications?.length) score += 1;
      return { r, score };
    })
    .sort((a, b) => b.score - a.score);
  return scored[0]?.r ?? null;
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastStop = cut.lastIndexOf(". ");
  return (lastStop > max * 0.6 ? cut.slice(0, lastStop + 1) : cut) + " [text shortened]";
}

export function toDrugLabel(ingredient: string, r: LabelResult): DrugLabel {
  const sections: Partial<Record<LabelSection, string>> = {};
  for (const s of LABEL_SECTIONS) {
    const joined = r[s]?.join(" ");
    if (joined && joined.trim()) sections[s] = clip(joined, LIMITS.labelSectionChars);
  }
  const brand = r.openfda?.brand_name?.[0];
  const generic = r.openfda?.generic_name?.[0] ?? ingredient;
  const title = brand && brand.toLowerCase() !== generic.toLowerCase() ? `${titleCase(generic)} (${brand})` : titleCase(generic);
  const url = r.set_id
    ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${encodeURIComponent(r.set_id)}`
    : `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(ingredient)}"`;
  const text = (Object.entries(sections) as [LabelSection, string][])
    .map(([k, v]) => `## ${SECTION_TITLES[k]}\n${v}`)
    .join("\n\n");
  return {
    ingredient,
    found: true,
    title,
    url,
    setId: r.set_id,
    effectiveTime: r.effective_time,
    sections,
    text,
  };
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function sectionTitles(label: DrugLabel): string[] {
  return (Object.keys(label.sections) as LabelSection[]).map((k) => SECTION_TITLES[k]);
}

/** Look up the label for one ingredient. Never throws: failures become a MissingLabel. */
export async function lookupLabel(ingredient: string): Promise<LabelLookup> {
  try {
    let results = await fetchResults(searchUrl("openfda.generic_name", ingredient));
    if (!results.some((r) => sectionLength(r) > 0)) {
      results = await fetchResults(searchUrl("openfda.substance_name", ingredient));
    }
    const best = pickBestLabel(ingredient, results);
    if (!best) return { ingredient, found: false, reason: "not_found" };
    return toDrugLabel(ingredient, best);
  } catch {
    return { ingredient, found: false, reason: "error" };
  }
}
