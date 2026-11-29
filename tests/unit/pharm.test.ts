import { describe, expect, it } from "vitest";
import { analyse, edges, overall } from "@/lib/pharm/engine";
import { findSubstance, SUBSTANCES } from "@/lib/pharm/kb";
import { buildSchedule } from "@/lib/pharm/schedule";

const rule = (inputs: string[], id: string) => analyse(inputs).findings.find((f) => f.rule === id);

describe("knowledge base", () => {
  it("resolves Pakistani brands, generics and local foods", () => {
    expect(findSubstance("Panadol")?.id).toBe("acetaminophen");
    expect(findSubstance("Brufen 400")?.id).toBe("ibuprofen");
    expect(findSubstance("karela ka juice")?.id).toBe("karela");
    expect(findSubstance("Risek")?.id).toBe("omeprazole");
    expect(findSubstance("unobtainium")).toBeUndefined();
  });
  it("has unique ids and valid ACB scores", () => {
    expect(new Set(SUBSTANCES.map((s) => s.id)).size).toBe(SUBSTANCES.length);
    for (const s of SUBSTANCES) if (s.acb) expect([1, 2, 3]).toContain(s.acb);
  });
});

describe("pharmacology engine: textbook interactions", () => {
  it("anticoagulant + antiplatelet bleeding is severe", () => expect(rule(["warfarin", "Disprin"], "bleeding")?.severity).toBe("severe"));
  it("fluconazole raises warfarin via CYP2C9 (narrow range) → severe", () => {
    const f = rule(["Coumadin", "Diflucan"], "cypInhibition");
    expect(f?.severity).toBe("severe");
    expect(f?.detail?.enzyme).toBe("2C9");
  });
  it("clarithromycin + simvastatin via CYP3A4 → severe", () => expect(rule(["Klaricid", "simvastatin"], "cypInhibition")?.severity).toBe("severe"));
  it("ciprofloxacin + theophylline via CYP1A2 → severe", () => expect(rule(["cipro", "theophylline"], "cypInhibition")?.severity).toBe("severe"));
  it("omeprazole blocks clopidogrel activation (CYP2C19) → moderate", () => expect(rule(["Risek", "Plavix"], "prodrugBlocked")?.severity).toBe("moderate"));
  it("rifampicin speeds up warfarin clearance → severe", () => expect(rule(["rifampicin", "warfarin"], "cypInduction")?.severity).toBe("severe"));
  it("ACE inhibitor + diuretic + NSAID is the triple whammy → severe", () => expect(rule(["lisinopril", "Lasix", "Brufen"], "tripleWhammy")?.severity).toBe("severe"));
  it("tramadol + sertraline → serotonin load severe", () => expect(rule(["Tramal", "Zoloft"], "serotonin")?.severity).toBe("severe"));
  it("two known QT drugs → severe", () => expect(rule(["azithromycin", "ondansetron"], "qt")?.severity).toBe("severe"));
  it("opioid + benzodiazepine → severe CNS depression", () => expect(rule(["tramadol", "Xanax"], "cns")?.severity).toBe("severe"));
  it("antacid binds ciprofloxacin", () => expect(rule(["ciprofloxacin", "Gaviscon"], "chelation")).toBeTruthy());
  it("Panadol + Calpol is the same ingredient twice → severe", () => expect(rule(["Panadol", "Calpol"], "duplicate")?.severity).toBe("severe"));
  it("paroxetine + chlorphenamine: ACB 6 → severe", () => {
    const r = analyse(["paroxetine", "Piriton"]);
    expect(r.acbTotal).toBe(6);
    expect(r.findings.find((f) => f.rule === "anticholinergic")?.severity).toBe("severe");
  });
  it("karela + glimepiride → low sugar risk", () => expect(rule(["karela juice", "Amaryl"], "hypoglycaemia")?.severity).toBe("moderate"));
  it("sildenafil + nitrate → severe", () => expect(rule(["Viagra", "isosorbide"], "nitratePde5")?.severity).toBe("severe"));
  it("metronidazole + alcohol → severe", () => expect(rule(["Flagyl", "alcohol"], "disulfiram")?.severity).toBe("severe"));
  it("spironolactone + ACE inhibitor → severe potassium", () => expect(rule(["Aldactone", "enalapril"], "potassiumHigh")?.severity).toBe("severe"));
  it("amoxicillin + paracetamol has no findings", () => expect(overall(analyse(["Amoxil", "Panadol"]).findings)).toBe("none"));
  it("reports unknown names, logs every rule, and builds network edges", () => {
    const r = analyse(["warfarin", "aspirin", "xyz"]);
    expect(r.unknown).toEqual(["xyz"]);
    expect(r.log.length).toBeGreaterThan(r.rulesEvaluated);
    expect(edges(r.findings)).toContainEqual(expect.objectContaining({ a: "aspirin", b: "warfarin", severity: "severe" }));
    expect(r.scores.bleeding).toBe(3);
  });
});

describe("dose clock", () => {
  const sub = (n: string) => findSubstance(n)!;
  it("keeps levothyroxine 4 h away from calcium", () => {
    const s = buildSchedule([{ substance: sub("levothyroxine"), perDay: 1 }, { substance: sub("calcium"), perDay: 1 }], "normal");
    expect(s.notes).toContainEqual(expect.objectContaining({ kind: "spacing", ok: true, hours: 4 }));
  });
  it("puts statins at night and food-needing drugs at meals", () => {
    const s = buildSchedule([{ substance: sub("simvastatin"), perDay: 1 }, { substance: sub("metformin"), perDay: 2 }], "normal");
    expect(s.doses.find((d) => d.id === "simvastatin")?.slot).toBe("bedtime");
    expect(s.doses.filter((d) => d.id === "metformin").map((d) => d.slot)).toEqual(["breakfast", "dinner"]);
  });
  it("Ramadan: sulfonylurea moves to Iftar, three-times-daily is flagged", () => {
    const s = buildSchedule([{ substance: sub("glimepiride"), perDay: 1 }, { substance: sub("amoxicillin"), perDay: 3 }], "ramadan");
    expect(s.doses.find((d) => d.id === "glimepiride")?.slot).toBe("iftarMeal");
    expect(s.notes).toContainEqual({ kind: "ramadanThreeTimes", name: "Amoxicillin" });
    expect(s.notes).toContainEqual({ kind: "ramadanSulfonylurea", name: "Glimepiride" });
  });
});

describe("engine edge cases", () => {
  it("same ingredient twice gives one duplicate finding", () => {
    expect(analyse(["Panadol", "Calpol"]).findings.filter((f) => f.rule === "duplicate")).toHaveLength(1);
  });
  it("runs fast enough for every keystroke", () => {
    const all = ["warfarin", "aspirin", "fluconazole", "tramadol", "sertraline", "omeprazole", "clopidogrel", "lisinopril", "furosemide", "ibuprofen"];
    const t = performance.now();
    for (let i = 0; i < 100; i++) analyse(all);
    expect((performance.now() - t) / 100).toBeLessThan(5);
  });
});

import { runBenchmark } from "@/lib/pharm/benchmark";
describe("benchmark", () => {
  it("runs the reference set and reports metrics", () => {
    const b = runBenchmark();
    console.log(`sens ${b.sensitivity.toFixed(2)} spec ${b.specificity.toFixed(2)} exact ${b.exact.toFixed(2)} within1 ${b.withinOne.toFixed(2)} kappa ${b.kappa.toFixed(2)}`);
    for (const r of b.rows) if (r.got !== r.expected) console.log(`  miss: ${r.items.join("+")} expected ${r.expected} got ${r.got}`);
    expect(b.rows.length).toBe(42);
    expect(b.sensitivity).toBeGreaterThan(0.8);
  });
});
