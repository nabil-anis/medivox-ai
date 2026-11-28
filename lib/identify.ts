import "server-only";
import { AppError } from "./errors";
import { generateJson } from "./gemini/client";
import { buildResolvePrompt, PHOTO_SYSTEM_PROMPT, RESOLVE_SYSTEM_PROMPT } from "./gemini/prompts";
import { photoAiResultSchema, resolveAiResultSchema, type IdentifyRequest, type ResolvedMedicine } from "./gemini/schemas";
import { LIMITS } from "./limits";
import { normalizeIngredients } from "./openfda/synonyms";

const UNKNOWN_NOTE = "Not recognised. Please type the generic ingredient.";

/** Check that the bytes really are the image type claimed (magic numbers), and not too big. */
export function validateImage(mimeType: string, b64: string): void {
  let head: Uint8Array;
  try {
    const bin = atob(b64.slice(0, 64));
    head = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    throw new AppError("bad_request", 400);
  }
  const bytes = Math.floor((b64.length * 3) / 4);
  if (bytes > (LIMITS.maxImageBase64Chars * 3) / 4) throw new AppError("payload_too_large", 413);
  const is = (sig: number[], offset = 0) => sig.every((b, i) => head[offset + i] === b);
  const ok =
    (mimeType === "image/jpeg" && is([0xff, 0xd8, 0xff])) ||
    (mimeType === "image/png" && is([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (mimeType === "image/webp" && is([0x52, 0x49, 0x46, 0x46]) && is([0x57, 0x45, 0x42, 0x50], 8));
  if (!ok) throw new AppError("bad_request", 400, "The image must be a JPEG, PNG or WebP picture.");
}

export async function identifyMedicines(req: IdentifyRequest): Promise<ResolvedMedicine[]> {
  if ("image" in req) {
    validateImage(req.image.mimeType, req.image.data);
    const ai = await generateJson({
      system: PHOTO_SYSTEM_PROMPT,
      parts: [{ inlineData: { mimeType: req.image.mimeType, data: req.image.data } }, { text: "List the medicines you can read in this photo." }],
      schema: photoAiResultSchema,
      temperature: 0,
    });
    const seen = new Set<string>();
    return ai.medicines
      .map((m) => ({ ...m, nameOnPack: m.nameOnPack.trim().replace(/[^\p{L}\p{N} .,'()/+%-]/gu, "").slice(0, LIMITS.medicineNameChars) }))
      .filter((m) => m.nameOnPack.length > 0 && !seen.has(m.nameOnPack.toLowerCase()) && seen.add(m.nameOnPack.toLowerCase()))
      .slice(0, LIMITS.maxMedicines)
      .map((m) => {
        const ingredients = m.status === "resolved" ? normalizeIngredients(m.ingredients) : [];
        return ingredients.length
          ? { input: m.nameOnPack, status: "resolved" as const, ingredients }
          : { input: m.nameOnPack, status: "unknown" as const, ingredients: [], note: UNKNOWN_NOTE };
      });
  }

  const names = req.names;
  const ai = await generateJson({
    system: RESOLVE_SYSTEM_PROMPT,
    parts: [{ text: buildResolvePrompt(names) }],
    schema: resolveAiResultSchema,
    temperature: 0,
  });
  // Match answers back to the inputs by position, falling back to name. Missing ones are unknown.
  return names.map((name, i) => {
    const hit =
      ai.medicines[i]?.input.trim().toLowerCase() === name.toLowerCase()
        ? ai.medicines[i]
        : ai.medicines.find((m) => m.input.trim().toLowerCase() === name.toLowerCase());
    if (!hit || hit.status === "unknown") return { input: name, status: "unknown", ingredients: [], note: hit?.note || UNKNOWN_NOTE };
    const ingredients = normalizeIngredients(hit.ingredients);
    if (!ingredients.length) return { input: name, status: "unknown", ingredients: [], note: UNKNOWN_NOTE };
    return { input: name, status: "resolved", ingredients, ...(hit.note ? { note: hit.note } : {}) };
  });
}
