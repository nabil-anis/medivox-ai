import { analyse, overall, type Severity } from "./engine";

/**
 * Reference set for evaluating the engine: well-documented combinations with
 * the severity class most standard references assign (BNF / Stockley's /
 * FDA labelling). Curated by the team; small and not independent of the
 * engine's knowledge, so results are an internal consistency check, not a
 * clinical validation.
 */
export type Expected = Severity | "none";

export interface RefCase {
  items: string[];
  expected: Expected;
  note: string;
}

export const REFERENCE: RefCase[] = [
  { items: ["warfarin", "aspirin"], expected: "severe", note: "Anticoagulant + antiplatelet: major bleeding" },
  { items: ["warfarin", "ibuprofen"], expected: "severe", note: "Anticoagulant + NSAID: GI bleeding" },
  { items: ["warfarin", "fluconazole"], expected: "severe", note: "CYP2C9 inhibition raises INR" },
  { items: ["warfarin", "metronidazole"], expected: "severe", note: "CYP2C9 inhibition raises INR" },
  { items: ["warfarin", "co-trimoxazole"], expected: "severe", note: "CYP2C9 inhibition raises INR" },
  { items: ["warfarin", "amiodarone"], expected: "severe", note: "CYP2C9 inhibition raises INR" },
  { items: ["warfarin", "rifampicin"], expected: "severe", note: "Induction: loss of anticoagulation" },
  { items: ["clarithromycin", "simvastatin"], expected: "severe", note: "CYP3A4: rhabdomyolysis (contraindicated)" },
  { items: ["sildenafil", "isosorbide"], expected: "severe", note: "Nitrate + PDE5: severe hypotension" },
  { items: ["tramadol", "sertraline"], expected: "severe", note: "Serotonin syndrome, seizures" },
  { items: ["linezolid", "sertraline"], expected: "severe", note: "MAO inhibition + SSRI" },
  { items: ["metronidazole", "alcohol"], expected: "severe", note: "Disulfiram-like reaction" },
  { items: ["ciprofloxacin", "theophylline"], expected: "severe", note: "CYP1A2: theophylline toxicity" },
  { items: ["spironolactone", "lisinopril"], expected: "severe", note: "Hyperkalaemia" },
  { items: ["lisinopril", "furosemide", "ibuprofen"], expected: "severe", note: "Triple whammy: acute kidney injury" },
  { items: ["methotrexate", "co-trimoxazole"], expected: "severe", note: "Methotrexate toxicity" },
  { items: ["tramadol", "alprazolam"], expected: "severe", note: "Opioid + benzodiazepine: respiratory depression" },
  { items: ["azithromycin", "ondansetron"], expected: "severe", note: "Two known QT prolongers" },
  { items: ["escitalopram", "azithromycin"], expected: "severe", note: "Two known QT prolongers" },
  { items: ["fluoxetine", "tramadol"], expected: "severe", note: "Serotonin syndrome; tramadol activation reduced" },
  { items: ["omeprazole", "clopidogrel"], expected: "moderate", note: "CYP2C19: reduced antiplatelet effect" },
  { items: ["ciprofloxacin", "antacid"], expected: "moderate", note: "Chelation: reduced absorption" },
  { items: ["levothyroxine", "calcium"], expected: "moderate", note: "Reduced absorption" },
  { items: ["doxycycline", "iron"], expected: "moderate", note: "Chelation: reduced absorption" },
  { items: ["glimepiride", "karela"], expected: "moderate", note: "Additive glucose lowering" },
  { items: ["aspirin", "ibuprofen"], expected: "moderate", note: "GI bleeding; reduced cardioprotection" },
  { items: ["lisinopril", "ibuprofen"], expected: "moderate", note: "Reduced kidney perfusion, BP effect" },
  { items: ["amlodipine", "simvastatin"], expected: "moderate", note: "Simvastatin dose limit (CYP3A4)" },
  { items: ["paroxetine", "chlorphenamine"], expected: "moderate", note: "High anticholinergic burden" },
  { items: ["alcohol", "paracetamol"], expected: "moderate", note: "Liver toxicity risk" },
  { items: ["gabapentin", "tramadol"], expected: "moderate", note: "CNS and respiratory depression" },
  { items: ["digoxin", "furosemide"], expected: "moderate", note: "Hypokalaemia increases digoxin toxicity" },
  { items: ["warfarin", "saag"], expected: "mild", note: "Vitamin K intake changes INR" },
  { items: ["amlodipine", "lisinopril", "bisoprolol"], expected: "mild", note: "Additive hypotension (often intended)" },
  { items: ["amoxicillin", "paracetamol"], expected: "none", note: "No known interaction" },
  { items: ["metformin", "sitagliptin"], expected: "none", note: "Common, low hypoglycaemia risk" },
  { items: ["cetirizine", "paracetamol"], expected: "none", note: "No known interaction" },
  { items: ["omeprazole", "amoxicillin"], expected: "none", note: "Used together in H. pylori therapy" },
  { items: ["rosuvastatin", "amlodipine"], expected: "none", note: "No clinically relevant interaction" },
  { items: ["atorvastatin", "metformin"], expected: "none", note: "No known interaction" },
  { items: ["losartan", "amlodipine"], expected: "none", note: "Common, intended combination" },
  { items: ["salbutamol", "cetirizine"], expected: "none", note: "No known interaction" },
];

export const CLASSES: Expected[] = ["none", "mild", "moderate", "severe"];

export interface BenchmarkRow extends RefCase {
  got: Expected;
  ms: number;
}

export interface BenchmarkResult {
  rows: BenchmarkRow[];
  /** confusion[expected][got] */
  confusion: Record<Expected, Record<Expected, number>>;
  sensitivity: number;
  specificity: number;
  exact: number;
  withinOne: number;
  kappa: number;
  meanMs: number;
}

export function runBenchmark(): BenchmarkResult {
  const rows: BenchmarkRow[] = REFERENCE.map((c) => {
    const r = analyse(c.items);
    return { ...c, got: overall(r.findings), ms: r.ms };
  });
  const confusion = Object.fromEntries(CLASSES.map((e) => [e, Object.fromEntries(CLASSES.map((g) => [g, 0]))])) as BenchmarkResult["confusion"];
  for (const r of rows) confusion[r.expected][r.got]++;
  const idx = (c: Expected) => CLASSES.indexOf(c);
  const pos = rows.filter((r) => r.expected !== "none");
  const neg = rows.filter((r) => r.expected === "none");
  const sensitivity = pos.filter((r) => r.got !== "none").length / pos.length;
  const specificity = neg.filter((r) => r.got === "none").length / neg.length;
  const exact = rows.filter((r) => r.got === r.expected).length / rows.length;
  const withinOne = rows.filter((r) => Math.abs(idx(r.got) - idx(r.expected)) <= 1).length / rows.length;
  // Cohen's kappa (unweighted) on the four severity classes.
  const n = rows.length;
  const pe = CLASSES.reduce((s, c) => s + (rows.filter((r) => r.expected === c).length / n) * (rows.filter((r) => r.got === c).length / n), 0);
  const kappa = (exact - pe) / (1 - pe);
  const meanMs = rows.reduce((s, r) => s + r.ms, 0) / n;
  return { rows, confusion, sensitivity, specificity, exact, withinOne, kappa, meanMs };
}
