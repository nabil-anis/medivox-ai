/**
 * MediVox pharmacology knowledge base.
 *
 * A small, hand-curated table of medicines commonly used in Pakistan (with local
 * brand names) plus foods, drinks and herbs, annotated with the properties a
 * clinical pharmacist reasons with. Values follow standard references:
 * - Anticholinergic burden: ACB scale (Boustani et al., 2008; Aging Brain Care update, 2012).
 * - QT prolongation: CredibleMeds categories ("known" risk of torsades, "possible").
 * - CYP450 roles: FDA "Drug Development and Drug Interactions" tables (strong / moderate).
 * - Everything else: BNF and Stockley's Drug Interactions summaries.
 *
 * This is an educational model, not a complete interaction database.
 */

export type Enzyme = "3A4" | "2C9" | "2C19" | "2D6" | "1A2";
export const ENZYMES: Enzyme[] = ["3A4", "2C9", "2C19", "2D6", "1A2"];

export type Strength = "strong" | "moderate";
export type BleedRole = "anticoagulant" | "antiplatelet" | "nsaid" | "minor";

export interface Substance {
  id: string;
  name: string;
  /** Brand names and spellings people use (lower case). */
  aliases: string[];
  kind: "medicine" | "food" | "herb" | "drink";
  class: string;
  /** Anticholinergic Cognitive Burden score, 0 to 3. */
  acb?: 1 | 2 | 3;
  qt?: "known" | "possible";
  bleed?: BleedRole;
  /** Serotonergic strength: 1 weak, 2 strong, 3 MAO inhibition. */
  sero?: 1 | 2 | 3;
  /** CNS depressant; "opioid" and "benzo" carry extra weight together. */
  cns?: "opioid" | "benzo" | "sedative";
  nsaid?: boolean;
  /** Renin-angiotensin blocker (ACE inhibitor or ARB). */
  raas?: boolean;
  diuretic?: boolean;
  /** Raises / lowers blood potassium. */
  kUp?: boolean;
  kDown?: boolean;
  /** Lowers blood sugar (1 mild, 2 can cause hypoglycaemia). */
  glucoseDown?: 1 | 2;
  hepatotoxic?: boolean;
  /** Lowers blood pressure (dizziness, falls when stacked). */
  bpDown?: boolean;
  /** Irritates the stomach lining (ulcer / GI bleeding risk). */
  giIrritant?: boolean;
  /** Binds other drugs in the gut (calcium, iron, magnesium, aluminium). */
  binder?: boolean;
  /** Absorption blocked by binders. */
  bindable?: boolean;
  /** Rich in vitamin K (lowers warfarin's effect if intake changes). */
  vitK?: boolean;
  nitrate?: boolean;
  pde5?: boolean;
  /** Reacts with alcohol (disulfiram-like). */
  disulfiram?: boolean;
  /** Narrow therapeutic index: small level changes matter. */
  nti?: boolean;
  /** Prodrug activated by an enzyme (blocking it weakens the drug). */
  prodrugOf?: Enzyme;
  cyp?: {
    sub?: Enzyme[];
    inh?: Partial<Record<Enzyme, Strength>>;
    ind?: Partial<Record<Enzyme, Strength>>;
  };
  /** Timing hints for the dose clock. */
  food?: "empty" | "with" | "any";
  time?: "morning" | "night" | "any";
}

const S = (s: Substance) => s;

export const SUBSTANCES: Substance[] = [
  // ---- Pain and inflammation ----
  S({ id: "acetaminophen", name: "Paracetamol", aliases: ["panadol", "calpol", "tylenol", "paracetamol", "acetaminophen", "provas"], kind: "medicine", class: "Analgesic", hepatotoxic: true, food: "any" }),
  S({ id: "ibuprofen", name: "Ibuprofen", aliases: ["brufen", "advil", "ibuprofen", "nurofen"], kind: "medicine", class: "NSAID", nsaid: true, bleed: "nsaid", giIrritant: true, cyp: { sub: ["2C9"] }, food: "with" }),
  S({ id: "diclofenac", name: "Diclofenac", aliases: ["voltaren", "dicloran", "diclofenac", "voren"], kind: "medicine", class: "NSAID", nsaid: true, bleed: "nsaid", giIrritant: true, hepatotoxic: true, cyp: { sub: ["2C9"] }, food: "with" }),
  S({ id: "naproxen", name: "Naproxen", aliases: ["naprosyn", "naproxen", "synflex"], kind: "medicine", class: "NSAID", nsaid: true, bleed: "nsaid", giIrritant: true, cyp: { sub: ["2C9"] }, food: "with" }),
  S({ id: "mefenamic", name: "Mefenamic acid", aliases: ["ponstan", "mefenamic acid", "mefenamic"], kind: "medicine", class: "NSAID", nsaid: true, bleed: "nsaid", giIrritant: true, cyp: { sub: ["2C9"] }, food: "with" }),
  S({ id: "aspirin", name: "Aspirin", aliases: ["disprin", "ecosprin", "aspirin", "loprin"], kind: "medicine", class: "Antiplatelet / NSAID", bleed: "antiplatelet", giIrritant: true, food: "with" }),
  S({ id: "tramadol", name: "Tramadol", aliases: ["tramal", "tramadol", "tonoflex"], kind: "medicine", class: "Opioid analgesic", cns: "opioid", sero: 2, prodrugOf: "2D6", cyp: { sub: ["2D6", "3A4"] }, food: "any" }),
  S({ id: "codeine", name: "Codeine", aliases: ["codeine", "corex"], kind: "medicine", class: "Opioid analgesic", cns: "opioid", acb: 1, prodrugOf: "2D6", cyp: { sub: ["2D6"] }, food: "any" }),
  S({ id: "prednisolone", name: "Prednisolone", aliases: ["deltacortril", "prednisolone"], kind: "medicine", class: "Corticosteroid", giIrritant: true, cyp: { sub: ["3A4"] }, food: "with", time: "morning" }),

  // ---- Blood thinners ----
  S({ id: "warfarin", name: "Warfarin", aliases: ["coumadin", "warfarin", "warf"], kind: "medicine", class: "Anticoagulant", bleed: "anticoagulant", nti: true, cyp: { sub: ["2C9", "3A4", "1A2"] }, food: "any", time: "night" }),
  S({ id: "clopidogrel", name: "Clopidogrel", aliases: ["plavix", "lowplat", "clopidogrel", "clopid"], kind: "medicine", class: "Antiplatelet", bleed: "antiplatelet", prodrugOf: "2C19", cyp: { sub: ["2C19"] }, food: "any" }),
  S({ id: "rivaroxaban", name: "Rivaroxaban", aliases: ["xarelto", "rivaroxaban"], kind: "medicine", class: "Anticoagulant", bleed: "anticoagulant", cyp: { sub: ["3A4"] }, food: "with" }),
  S({ id: "apixaban", name: "Apixaban", aliases: ["eliquis", "apixaban"], kind: "medicine", class: "Anticoagulant", bleed: "anticoagulant", cyp: { sub: ["3A4"] }, food: "any" }),

  // ---- Antibiotics and antifungals ----
  S({ id: "amoxicillin", name: "Amoxicillin", aliases: ["amoxil", "amoxicillin", "augmentin", "amoxiclav"], kind: "medicine", class: "Penicillin antibiotic", food: "any" }),
  S({ id: "ciprofloxacin", name: "Ciprofloxacin", aliases: ["ciproxin", "ciprofloxacin", "cipro", "novidat"], kind: "medicine", class: "Fluoroquinolone", qt: "known", bindable: true, cyp: { inh: { "1A2": "strong" } }, food: "any" }),
  S({ id: "levofloxacin", name: "Levofloxacin", aliases: ["leflox", "levofloxacin", "tavanic"], kind: "medicine", class: "Fluoroquinolone", qt: "known", bindable: true, food: "any" }),
  S({ id: "azithromycin", name: "Azithromycin", aliases: ["zithromax", "azomax", "azithromycin", "azitma"], kind: "medicine", class: "Macrolide", qt: "known", food: "any" }),
  S({ id: "clarithromycin", name: "Clarithromycin", aliases: ["klaricid", "clarithromycin"], kind: "medicine", class: "Macrolide", qt: "known", cyp: { sub: ["3A4"], inh: { "3A4": "strong" } }, food: "any" }),
  S({ id: "doxycycline", name: "Doxycycline", aliases: ["vibramycin", "doxycycline", "doxy"], kind: "medicine", class: "Tetracycline", bindable: true, food: "with" }),
  S({ id: "metronidazole", name: "Metronidazole", aliases: ["flagyl", "metronidazole", "metrozine"], kind: "medicine", class: "Nitroimidazole", qt: "possible", disulfiram: true, cyp: { inh: { "2C9": "moderate" } }, food: "with" }),
  S({ id: "fluconazole", name: "Fluconazole", aliases: ["diflucan", "fluconazole", "flucan"], kind: "medicine", class: "Azole antifungal", qt: "known", cyp: { inh: { "2C9": "moderate", "2C19": "strong", "3A4": "moderate" } }, food: "any" }),
  S({ id: "cotrimoxazole", name: "Co-trimoxazole", aliases: ["septran", "bactrim", "co-trimoxazole", "cotrimoxazole"], kind: "medicine", class: "Sulfonamide + trimethoprim", kUp: true, cyp: { inh: { "2C9": "moderate" } }, food: "any" }),
  S({ id: "rifampicin", name: "Rifampicin", aliases: ["rifadin", "rifampicin", "rifampin"], kind: "medicine", class: "Anti-TB", hepatotoxic: true, cyp: { ind: { "3A4": "strong", "2C9": "strong", "2C19": "strong" } }, food: "empty", time: "morning" }),
  S({ id: "isoniazid", name: "Isoniazid", aliases: ["isoniazid", "inh"], kind: "medicine", class: "Anti-TB", hepatotoxic: true, food: "empty", time: "morning" }),

  // ---- Heart and blood pressure ----
  S({ id: "amlodipine", name: "Amlodipine", aliases: ["norvasc", "amlodipine", "amlo"], kind: "medicine", class: "Calcium-channel blocker", bpDown: true, cyp: { sub: ["3A4"] }, food: "any" }),
  S({ id: "lisinopril", name: "Lisinopril", aliases: ["zestril", "lisinopril"], kind: "medicine", class: "ACE inhibitor", raas: true, kUp: true, bpDown: true, food: "any" }),
  S({ id: "enalapril", name: "Enalapril", aliases: ["renitec", "enalapril"], kind: "medicine", class: "ACE inhibitor", raas: true, kUp: true, bpDown: true, food: "any" }),
  S({ id: "captopril", name: "Captopril", aliases: ["capoten", "captopril"], kind: "medicine", class: "ACE inhibitor", raas: true, kUp: true, bpDown: true, food: "empty" }),
  S({ id: "losartan", name: "Losartan", aliases: ["cozaar", "losartan", "eziday"], kind: "medicine", class: "ARB", raas: true, kUp: true, bpDown: true, cyp: { sub: ["2C9", "3A4"] }, food: "any" }),
  S({ id: "valsartan", name: "Valsartan", aliases: ["diovan", "valsartan"], kind: "medicine", class: "ARB", raas: true, kUp: true, bpDown: true, food: "any" }),
  S({ id: "hydrochlorothiazide", name: "Hydrochlorothiazide", aliases: ["hydrochlorothiazide", "hctz", "esidrex"], kind: "medicine", class: "Thiazide diuretic", diuretic: true, kDown: true, bpDown: true, food: "any", time: "morning" }),
  S({ id: "furosemide", name: "Furosemide", aliases: ["lasix", "furosemide", "frusemide"], kind: "medicine", class: "Loop diuretic", diuretic: true, kDown: true, bpDown: true, food: "any", time: "morning" }),
  S({ id: "spironolactone", name: "Spironolactone", aliases: ["aldactone", "spironolactone"], kind: "medicine", class: "Potassium-sparing diuretic", diuretic: true, kUp: true, bpDown: true, food: "with", time: "morning" }),
  S({ id: "bisoprolol", name: "Bisoprolol", aliases: ["concor", "bisoprolol"], kind: "medicine", class: "Beta-blocker", bpDown: true, food: "any", time: "morning" }),
  S({ id: "propranolol", name: "Propranolol", aliases: ["inderal", "propranolol"], kind: "medicine", class: "Beta-blocker", bpDown: true, cyp: { sub: ["2D6", "1A2"] }, food: "any" }),
  S({ id: "simvastatin", name: "Simvastatin", aliases: ["zocor", "simvastatin"], kind: "medicine", class: "Statin", nti: true, cyp: { sub: ["3A4"] }, food: "any", time: "night" }),
  S({ id: "atorvastatin", name: "Atorvastatin", aliases: ["lipitor", "atorvastatin", "atorva"], kind: "medicine", class: "Statin", cyp: { sub: ["3A4"] }, food: "any" }),
  S({ id: "rosuvastatin", name: "Rosuvastatin", aliases: ["crestor", "rosuvastatin", "rovista"], kind: "medicine", class: "Statin", food: "any" }),
  S({ id: "digoxin", name: "Digoxin", aliases: ["lanoxin", "digoxin"], kind: "medicine", class: "Cardiac glycoside", nti: true, food: "any" }),
  S({ id: "amiodarone", name: "Amiodarone", aliases: ["cordarone", "amiodarone"], kind: "medicine", class: "Antiarrhythmic", qt: "known", nti: true, cyp: { inh: { "2C9": "moderate", "3A4": "moderate", "2D6": "moderate" } }, food: "with" }),
  S({ id: "isosorbide", name: "Isosorbide mononitrate", aliases: ["imdur", "isosorbide", "angised", "nitroglycerin", "gtn"], kind: "medicine", class: "Nitrate", nitrate: true, bpDown: true, food: "any", time: "morning" }),
  S({ id: "sildenafil", name: "Sildenafil", aliases: ["viagra", "sildenafil", "vega"], kind: "medicine", class: "PDE5 inhibitor", pde5: true, bpDown: true, cyp: { sub: ["3A4"] }, food: "empty" }),
  S({ id: "potassium", name: "Potassium chloride", aliases: ["potassium chloride", "k-cl", "slow-k", "potassium"], kind: "medicine", class: "Potassium supplement", kUp: true, food: "with" }),

  // ---- Diabetes ----
  S({ id: "metformin", name: "Metformin", aliases: ["glucophage", "metformin", "neodipar"], kind: "medicine", class: "Biguanide", glucoseDown: 1, food: "with" }),
  S({ id: "glimepiride", name: "Glimepiride", aliases: ["amaryl", "glimepiride", "getryl"], kind: "medicine", class: "Sulfonylurea", glucoseDown: 2, cyp: { sub: ["2C9"] }, food: "with", time: "morning" }),
  S({ id: "gliclazide", name: "Gliclazide", aliases: ["diamicron", "gliclazide"], kind: "medicine", class: "Sulfonylurea", glucoseDown: 2, cyp: { sub: ["2C9"] }, food: "with", time: "morning" }),
  S({ id: "glibenclamide", name: "Glibenclamide", aliases: ["daonil", "glibenclamide", "glyburide"], kind: "medicine", class: "Sulfonylurea", glucoseDown: 2, cyp: { sub: ["2C9", "3A4"] }, food: "with", time: "morning" }),
  S({ id: "insulin", name: "Insulin", aliases: ["insulin", "mixtard", "lantus", "novorapid"], kind: "medicine", class: "Insulin", glucoseDown: 2, food: "with" }),
  S({ id: "sitagliptin", name: "Sitagliptin", aliases: ["januvia", "sitagliptin", "sitaglu"], kind: "medicine", class: "DPP-4 inhibitor", glucoseDown: 1, food: "any" }),

  // ---- Stomach ----
  S({ id: "omeprazole", name: "Omeprazole", aliases: ["risek", "losec", "omeprazole", "omega"], kind: "medicine", class: "Proton-pump inhibitor", cyp: { sub: ["2C19"], inh: { "2C19": "moderate" } }, food: "empty", time: "morning" }),
  S({ id: "esomeprazole", name: "Esomeprazole", aliases: ["nexum", "nexium", "esomeprazole", "esso"], kind: "medicine", class: "Proton-pump inhibitor", cyp: { sub: ["2C19"], inh: { "2C19": "moderate" } }, food: "empty", time: "morning" }),
  S({ id: "antacid", name: "Antacid (Al/Mg hydroxide)", aliases: ["antacid", "gaviscon", "mucaine", "maalox", "digene"], kind: "medicine", class: "Antacid", binder: true, food: "with" }),
  S({ id: "calcium", name: "Calcium carbonate", aliases: ["calcium", "cac-1000", "calcium carbonate", "os-cal"], kind: "medicine", class: "Mineral supplement", binder: true, food: "with" }),
  S({ id: "iron", name: "Ferrous sulfate (iron)", aliases: ["iron", "ferrous sulfate", "fefol", "ferosoft", "sangobion"], kind: "medicine", class: "Mineral supplement", binder: true, food: "empty" }),
  S({ id: "domperidone", name: "Domperidone", aliases: ["motilium", "domperidone", "domel"], kind: "medicine", class: "Antiemetic", qt: "known", cyp: { sub: ["3A4"] }, food: "empty" }),
  S({ id: "ondansetron", name: "Ondansetron", aliases: ["zofran", "onset", "ondansetron", "ondan"], kind: "medicine", class: "Antiemetic (5-HT3)", qt: "known", sero: 1, cyp: { sub: ["3A4"] }, food: "any" }),
  S({ id: "metoclopramide", name: "Metoclopramide", aliases: ["maxolon", "metoclopramide"], kind: "medicine", class: "Antiemetic", acb: 1, food: "empty" }),

  // ---- Mind and nerves ----
  S({ id: "sertraline", name: "Sertraline", aliases: ["zoloft", "sertraline", "serlift"], kind: "medicine", class: "SSRI", sero: 2, bleed: "minor", qt: "possible", food: "any" }),
  S({ id: "fluoxetine", name: "Fluoxetine", aliases: ["prozac", "fluoxetine", "flux"], kind: "medicine", class: "SSRI", sero: 2, bleed: "minor", qt: "possible", cyp: { inh: { "2D6": "strong" } }, food: "any", time: "morning" }),
  S({ id: "paroxetine", name: "Paroxetine", aliases: ["paxil", "seroxat", "paroxetine"], kind: "medicine", class: "SSRI", sero: 2, bleed: "minor", acb: 3, cyp: { inh: { "2D6": "strong" } }, food: "any" }),
  S({ id: "escitalopram", name: "Escitalopram", aliases: ["cipralex", "lexapro", "escitalopram", "nexito"], kind: "medicine", class: "SSRI", sero: 2, bleed: "minor", qt: "known", cyp: { sub: ["2C19"] }, food: "any" }),
  S({ id: "citalopram", name: "Citalopram", aliases: ["celexa", "citalopram"], kind: "medicine", class: "SSRI", sero: 2, bleed: "minor", qt: "known", cyp: { sub: ["2C19"] }, food: "any" }),
  S({ id: "amitriptyline", name: "Amitriptyline", aliases: ["tryptanol", "elavil", "amitriptyline"], kind: "medicine", class: "Tricyclic antidepressant", acb: 3, qt: "possible", sero: 1, cns: "sedative", cyp: { sub: ["2D6"] }, food: "any", time: "night" }),
  S({ id: "alprazolam", name: "Alprazolam", aliases: ["xanax", "alprazolam", "alp", "xanor"], kind: "medicine", class: "Benzodiazepine", cns: "benzo", cyp: { sub: ["3A4"] }, food: "any", time: "night" }),
  S({ id: "diazepam", name: "Diazepam", aliases: ["valium", "diazepam", "dizep"], kind: "medicine", class: "Benzodiazepine", cns: "benzo", acb: 1, cyp: { sub: ["2C19", "3A4"] }, food: "any", time: "night" }),
  S({ id: "clonazepam", name: "Clonazepam", aliases: ["rivotril", "clonazepam"], kind: "medicine", class: "Benzodiazepine", cns: "benzo", cyp: { sub: ["3A4"] }, food: "any", time: "night" }),
  S({ id: "lorazepam", name: "Lorazepam", aliases: ["ativan", "lorazepam"], kind: "medicine", class: "Benzodiazepine", cns: "benzo", food: "any", time: "night" }),
  S({ id: "zolpidem", name: "Zolpidem", aliases: ["ambien", "zolpidem", "zolpi"], kind: "medicine", class: "Hypnotic", cns: "sedative", cyp: { sub: ["3A4"] }, food: "empty", time: "night" }),
  S({ id: "pregabalin", name: "Pregabalin", aliases: ["lyrica", "pregabalin", "gaba-p"], kind: "medicine", class: "Gabapentinoid", cns: "sedative", food: "any" }),
  S({ id: "gabapentin", name: "Gabapentin", aliases: ["neurontin", "gabapentin", "gabix"], kind: "medicine", class: "Gabapentinoid", cns: "sedative", food: "any" }),
  S({ id: "quetiapine", name: "Quetiapine", aliases: ["seroquel", "quetiapine", "qusel"], kind: "medicine", class: "Antipsychotic", acb: 3, qt: "possible", cns: "sedative", cyp: { sub: ["3A4"] }, food: "any", time: "night" }),
  S({ id: "olanzapine", name: "Olanzapine", aliases: ["zyprexa", "olanzapine", "olanzia"], kind: "medicine", class: "Antipsychotic", acb: 3, cns: "sedative", cyp: { sub: ["1A2"] }, food: "any", time: "night" }),
  S({ id: "haloperidol", name: "Haloperidol", aliases: ["serenace", "haldol", "haloperidol"], kind: "medicine", class: "Antipsychotic", acb: 1, qt: "known", cyp: { sub: ["3A4", "2D6"] }, food: "any" }),
  S({ id: "carbamazepine", name: "Carbamazepine", aliases: ["tegral", "tegretol", "carbamazepine"], kind: "medicine", class: "Antiepileptic", acb: 2, cns: "sedative", nti: true, cyp: { sub: ["3A4"], ind: { "3A4": "strong" } }, food: "with" }),
  S({ id: "phenytoin", name: "Phenytoin", aliases: ["epanutin", "dilantin", "phenytoin"], kind: "medicine", class: "Antiepileptic", nti: true, cyp: { sub: ["2C9", "2C19"], ind: { "3A4": "strong" } }, food: "any" }),
  S({ id: "sumatriptan", name: "Sumatriptan", aliases: ["imigran", "sumatriptan"], kind: "medicine", class: "Triptan", sero: 1, food: "any" }),
  S({ id: "linezolid", name: "Linezolid", aliases: ["zyvox", "linezolid"], kind: "medicine", class: "Oxazolidinone (MAO inhibitor)", sero: 3, food: "any" }),

  // ---- Allergy, cough, breathing ----
  S({ id: "chlorphenamine", name: "Chlorphenamine", aliases: ["piriton", "chlorphenamine", "chlorpheniramine"], kind: "medicine", class: "Sedating antihistamine", acb: 3, cns: "sedative", food: "any" }),
  S({ id: "pheniramine", name: "Pheniramine", aliases: ["avil", "pheniramine"], kind: "medicine", class: "Sedating antihistamine", acb: 3, cns: "sedative", food: "any" }),
  S({ id: "promethazine", name: "Promethazine", aliases: ["phenergan", "promethazine"], kind: "medicine", class: "Sedating antihistamine", acb: 3, qt: "possible", cns: "sedative", food: "any", time: "night" }),
  S({ id: "diphenhydramine", name: "Diphenhydramine", aliases: ["benadryl", "diphenhydramine"], kind: "medicine", class: "Sedating antihistamine", acb: 3, cns: "sedative", food: "any" }),
  S({ id: "cetirizine", name: "Cetirizine", aliases: ["zyrtec", "cetirizine", "rigix"], kind: "medicine", class: "Antihistamine", acb: 1, food: "any" }),
  S({ id: "loratadine", name: "Loratadine", aliases: ["claritin", "loratadine", "softin"], kind: "medicine", class: "Antihistamine", acb: 1, cyp: { sub: ["3A4", "2D6"] }, food: "any" }),
  S({ id: "fexofenadine", name: "Fexofenadine", aliases: ["telfast", "fexofenadine", "fexet"], kind: "medicine", class: "Antihistamine", food: "any" }),
  S({ id: "dextromethorphan", name: "Dextromethorphan", aliases: ["dextromethorphan", "tixylix", "robitussin", "dm syrup"], kind: "medicine", class: "Cough suppressant", sero: 1, cyp: { sub: ["2D6"] }, food: "any" }),
  S({ id: "theophylline", name: "Theophylline", aliases: ["theophylline", "theo-dur", "quibron", "aminophylline"], kind: "medicine", class: "Bronchodilator", nti: true, cyp: { sub: ["1A2"] }, food: "any" }),
  S({ id: "salbutamol", name: "Salbutamol", aliases: ["ventolin", "salbutamol", "albuterol"], kind: "medicine", class: "Bronchodilator", kDown: true, food: "any" }),

  // ---- Other ----
  S({ id: "levothyroxine", name: "Levothyroxine", aliases: ["thyroxine", "euthyrox", "levothyroxine", "synthroid"], kind: "medicine", class: "Thyroid hormone", bindable: true, nti: true, food: "empty", time: "morning" }),
  S({ id: "methotrexate", name: "Methotrexate", aliases: ["methotrexate", "mtx"], kind: "medicine", class: "Antimetabolite", hepatotoxic: true, nti: true, food: "any" }),

  // ---- Foods, drinks and herbs ----
  S({ id: "alcohol", name: "Alcohol", aliases: ["alcohol", "beer", "wine", "whisky"], kind: "drink", class: "Drink", cns: "sedative", hepatotoxic: true, giIrritant: true, glucoseDown: 1 }),
  S({ id: "grapefruit", name: "Grapefruit juice", aliases: ["grapefruit", "grapefruit juice", "chakotra"], kind: "drink", class: "Fruit juice", cyp: { inh: { "3A4": "strong" } } }),
  S({ id: "karela", name: "Karela (bitter gourd) juice", aliases: ["karela", "karela juice", "bitter gourd", "bitter melon", "karela ka juice"], kind: "drink", class: "Traditional remedy", glucoseDown: 1 }),
  S({ id: "saag", name: "Saag / palak (leafy greens)", aliases: ["saag", "palak", "spinach", "methi", "leafy greens"], kind: "food", class: "Vitamin-K-rich food", vitK: true }),
  S({ id: "milk", name: "Milk, lassi, dahi", aliases: ["milk", "doodh", "lassi", "dahi", "yogurt", "chai", "dairy"], kind: "food", class: "Dairy (calcium)", binder: true }),
  S({ id: "garlic", name: "Garlic supplement", aliases: ["garlic", "lehsan", "garlic capsule"], kind: "herb", class: "Herbal supplement", bleed: "minor" }),
  S({ id: "ginkgo", name: "Ginkgo biloba", aliases: ["ginkgo", "ginkgo biloba"], kind: "herb", class: "Herbal supplement", bleed: "minor" }),
  S({ id: "stjohnswort", name: "St John's wort", aliases: ["st john's wort", "st johns wort", "hypericum"], kind: "herb", class: "Herbal supplement", sero: 2, cyp: { ind: { "3A4": "strong", "2C9": "moderate" } } }),
  S({ id: "caffeine", name: "Caffeine (coffee, tea)", aliases: ["coffee", "caffeine", "tea", "energy drink", "red bull"], kind: "drink", class: "Stimulant", cyp: { sub: ["1A2"] } }),
];

/** Lookup by id, name or any alias (case-insensitive). */
const INDEX = new Map<string, Substance>();
for (const s of SUBSTANCES) {
  INDEX.set(s.id, s);
  INDEX.set(s.name.toLowerCase(), s);
  for (const a of s.aliases) INDEX.set(a, s);
}

export function findSubstance(query: string): Substance | undefined {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  return INDEX.get(q) ?? INDEX.get(q.replace(/\s+\d.*$/, "")) ?? SUBSTANCES.find((s) => s.aliases.some((a) => a.length > 3 && q.includes(a)));
}

/** Suggestions for the search box. */
export function searchSubstances(query: string, limit = 8): Substance[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: [number, Substance][] = [];
  for (const s of SUBSTANCES) {
    const names = [s.name.toLowerCase(), ...s.aliases];
    const best = Math.min(...names.map((n) => (n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 9)));
    if (best < 9) scored.push([best, s]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map(([, s]) => s);
}
