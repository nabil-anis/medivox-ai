/**
 * openFDA uses US (USAN) generic names. Many countries, including Pakistan,
 * use British / international (INN / BAN) names. This maps the common ones.
 */
export const INTERNATIONAL_TO_US: Record<string, string> = {
  paracetamol: "acetaminophen",
  salbutamol: "albuterol",
  adrenaline: "epinephrine",
  noradrenaline: "norepinephrine",
  frusemide: "furosemide",
  glibenclamide: "glyburide",
  lignocaine: "lidocaine",
  pethidine: "meperidine",
  "co-trimoxazole": "sulfamethoxazole and trimethoprim",
  cotrimoxazole: "sulfamethoxazole and trimethoprim",
  "co-amoxiclav": "amoxicillin and clavulanate",
  coamoxiclav: "amoxicillin and clavulanate",
  "clavulanic acid": "clavulanate",
  "acetylsalicylic acid": "aspirin",
  thyroxine: "levothyroxine",
  bendrofluazide: "bendroflumethiazide",
  beclometasone: "beclomethasone",
  ciclosporin: "cyclosporine",
  cyclosporin: "cyclosporine",
  dexamfetamine: "dextroamphetamine",
  dicycloverine: "dicyclomine",
  eformoterol: "formoterol",
  ergometrine: "ergonovine",
  isoprenaline: "isoproterenol",
  mesalazine: "mesalamine",
  orciprenaline: "metaproterenol",
  phenobarbitone: "phenobarbital",
  phytomenadione: "phytonadione",
  rifampicin: "rifampin",
  "sodium valproate": "valproic acid",
  amethocaine: "tetracaine",
  aciclovir: "acyclovir",
  valaciclovir: "valacyclovir",
  cefalexin: "cephalexin",
  chlorphenamine: "chlorpheniramine",
  colecalciferol: "cholecalciferol",
  dimeticone: "dimethicone",
  oestradiol: "estradiol",
  sulphasalazine: "sulfasalazine",
  torasemide: "torsemide",
  "glyceryl trinitrate": "nitroglycerin",
};

/** A few combination generic names that should be split into ingredients. */
const COMBINATION_SEPARATORS = /\s*(?:\+|\/|,|\band\b|\bwith\b|&)\s*/i;

const SALT_SUFFIXES = [
  "hydrochloride",
  "hcl",
  "sodium",
  "potassium",
  "calcium",
  "magnesium",
  "maleate",
  "mesylate",
  "besylate",
  "besilate",
  "succinate",
  "tartrate",
  "fumarate",
  "citrate",
  "sulfate",
  "sulphate",
  "phosphate",
  "acetate",
  "bromide",
  "hyclate",
  "monohydrate",
  "trihydrate",
  "dihydrate",
];

function tidy(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|µg|g|ml|iu|%)\b/gi, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Map one ingredient name to the US name openFDA expects. */
export function toUsName(name: string): string {
  const t = tidy(name);
  if (!t) return t;
  if (INTERNATIONAL_TO_US[t]) return INTERNATIONAL_TO_US[t];
  // Drop common salt suffixes, then try again ("warfarin sodium" -> "warfarin").
  const words = t.split(" ");
  while (words.length > 1 && SALT_SUFFIXES.includes(words[words.length - 1]!)) words.pop();
  const base = words.join(" ");
  return INTERNATIONAL_TO_US[base] ?? base;
}

/**
 * Normalise a list of ingredient names: split combinations, map to US names,
 * remove duplicates. Returns names in lower case.
 */
export function normalizeIngredients(names: string[]): string[] {
  const out: string[] = [];
  for (const raw of names) {
    for (const part of raw.split(COMBINATION_SEPARATORS)) {
      const mapped = toUsName(part);
      if (!mapped) continue;
      // A mapping can itself be a combination ("co-trimoxazole").
      for (const piece of mapped.split(/\s+and\s+/)) {
        const p = piece.trim();
        if (p.length >= 2 && !out.includes(p)) out.push(p);
      }
    }
  }
  return out;
}
