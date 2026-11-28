import { normalizeIngredients } from "./synonyms";

/**
 * A small offline list of common brand names (sold in Pakistan) and their
 * generic ingredients. Used only to pre-fill guesses when there is no internet;
 * the user must still confirm every ingredient.
 */
export const BRANDS: Record<string, string[]> = {
  panadol: ["paracetamol"],
  calpol: ["paracetamol"],
  tylenol: ["acetaminophen"],
  brufen: ["ibuprofen"],
  advil: ["ibuprofen"],
  disprin: ["aspirin"],
  loprin: ["aspirin"],
  augmentin: ["amoxicillin", "clavulanic acid"],
  amoxil: ["amoxicillin"],
  flagyl: ["metronidazole"],
  ponstan: ["mefenamic acid"],
  risek: ["omeprazole"],
  nexium: ["esomeprazole"],
  glucophage: ["metformin"],
  ventolin: ["salbutamol"],
  norvasc: ["amlodipine"],
  lipitor: ["atorvastatin"],
  plavix: ["clopidogrel"],
  coumadin: ["warfarin"],
  zithromax: ["azithromycin"],
  cipro: ["ciprofloxacin"],
  zyrtec: ["cetirizine"],
};

/** Offline guess: a known brand, else treat the name itself as a generic (mapped to the US name). */
export function guessIngredients(name: string): string[] {
  const key = name.trim().toLowerCase().replace(/\s+\d.*$/, "");
  return normalizeIngredients(BRANDS[key] ?? [name]);
}
