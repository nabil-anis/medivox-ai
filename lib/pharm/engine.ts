import { ENZYMES, findSubstance, type Enzyme, type Substance } from "./kb";

/**
 * MediVox pharmacology engine.
 *
 * A deterministic, explainable rule engine. Each rule looks for a known
 * mechanism (two drugs doing the same harmful thing, or one drug changing how
 * another is handled) and reports which substances are involved, which organs
 * are at risk, and how serious it is. Runs entirely on the device in
 * well under a millisecond per rule, and logs every step.
 */

export type Severity = "severe" | "moderate" | "mild";
export type Organ = "brain" | "eyes" | "heart" | "lungs" | "liver" | "stomach" | "kidneys" | "pancreas" | "bladder" | "blood";

export type RuleId =
  | "duplicate"
  | "bleeding"
  | "qt"
  | "serotonin"
  | "cns"
  | "tripleWhammy"
  | "potassiumHigh"
  | "potassiumLowDigoxin"
  | "hypoglycaemia"
  | "anticholinergic"
  | "liver"
  | "giBleed"
  | "bpStack"
  | "nitratePde5"
  | "disulfiram"
  | "methotrexateClearance"
  | "cypInhibition"
  | "cypInduction"
  | "prodrugBlocked"
  | "chelation"
  | "vitaminK";

export interface Finding {
  rule: RuleId;
  severity: Severity;
  /** Substance ids involved. */
  members: string[];
  organs: Organ[];
  /** Extra details for the explanation (enzyme, score...). */
  detail?: { enzyme?: Enzyme; perpetrator?: string; victim?: string; score?: number };
}

export type Axis = "bleeding" | "heart" | "serotonin" | "sedation" | "kidney" | "potassium" | "sugar" | "anticholinergic" | "liver";
export const AXES: Axis[] = ["bleeding", "heart", "serotonin", "sedation", "kidney", "potassium", "sugar", "anticholinergic", "liver"];

export interface LogLine {
  t: number;
  level: "INFO" | "MATCH" | "WARN" | "OK";
  text: string;
}

export interface EngineResult {
  substances: Substance[];
  unknown: string[];
  findings: Finding[];
  /** 0 (none) to 3 (high) per risk axis. */
  scores: Record<Axis, number>;
  acbTotal: number;
  log: LogLine[];
  ms: number;
  rulesEvaluated: number;
}

const SEV_RANK: Record<Severity, number> = { mild: 1, moderate: 2, severe: 3 };
export const severityRank = (s: Severity) => SEV_RANK[s];

type Ctx = { subs: Substance[]; add: (f: Finding) => void; log: (level: LogLine["level"], text: string) => void };
type Rule = { id: RuleId; name: string; run: (c: Ctx) => void };

const names = (xs: Substance[]) => xs.map((s) => s.name).join(" + ");
const ids = (xs: Substance[]) => xs.map((s) => s.id);

const RULES: Rule[] = [
  {
    id: "duplicate",
    name: "therapeutic duplication",
    run: ({ subs, add }) => {
      const byClass = new Map<string, Substance[]>();
      // Same ingredient twice is handled separately (it is a dose problem).
      for (const s of subs) if (s.kind === "medicine" && !s.id.endsWith("#dup")) byClass.set(s.class, [...(byClass.get(s.class) ?? []), s]);
      for (const [cls, group] of byClass) {
        if (group.length < 2) continue;
        const sev: Severity = cls === "NSAID" || cls === "Anticoagulant" || cls === "Sulfonylurea" || cls === "Benzodiazepine" ? "severe" : "moderate";
        add({ rule: "duplicate", severity: sev, members: ids(group), organs: cls === "NSAID" ? ["stomach", "kidneys"] : [] });
      }
    },
  },
  {
    id: "bleeding",
    name: "bleeding stack",
    run: ({ subs, add }) => {
      const b = subs.filter((s) => s.bleed);
      if (b.length < 2) return;
      const role = (r: string) => b.filter((s) => s.bleed === r).length;
      const anticoag = role("anticoagulant");
      const major = anticoag + role("antiplatelet") + role("nsaid");
      const sev: Severity = anticoag >= 1 && major >= 2 ? "severe" : major >= 2 ? "moderate" : major === 1 ? "moderate" : "mild";
      add({ rule: "bleeding", severity: sev, members: ids(b), organs: ["blood", "stomach", "brain"] });
    },
  },
  {
    id: "giBleed",
    name: "stomach lining stack",
    run: ({ subs, add }) => {
      const g = subs.filter((s) => s.giIrritant);
      if (g.length < 2 || !g.some((s) => s.nsaid || s.id === "aspirin")) return;
      // Already covered by therapeutic duplication when it is only NSAIDs.
      if (g.every((s) => s.nsaid)) return;
      add({ rule: "giBleed", severity: "moderate", members: ids(g), organs: ["stomach"] });
    },
  },
  {
    id: "qt",
    name: "QT prolongation stack",
    run: ({ subs, add }) => {
      const q = subs.filter((s) => s.qt);
      if (q.length < 2) return;
      const known = q.filter((s) => s.qt === "known").length;
      const sev: Severity = known >= 2 ? "severe" : known === 1 ? "moderate" : "mild";
      add({ rule: "qt", severity: sev, members: ids(q), organs: ["heart"] });
    },
  },
  {
    id: "serotonin",
    name: "serotonin load",
    run: ({ subs, add }) => {
      const s5 = subs.filter((s) => s.sero);
      if (s5.length < 2) return;
      const load = s5.reduce((n, s) => n + (s.sero ?? 0), 0);
      const sev: Severity = s5.some((s) => s.sero === 3) || load >= 4 ? "severe" : load >= 3 ? "moderate" : "mild";
      add({ rule: "serotonin", severity: sev, members: ids(s5), organs: ["brain", "heart"], detail: { score: load } });
    },
  },
  {
    id: "cns",
    name: "CNS depression",
    run: ({ subs, add }) => {
      const c = subs.filter((s) => s.cns);
      if (c.length < 2) return;
      const opioid = c.some((s) => s.cns === "opioid");
      const benzo = c.some((s) => s.cns === "benzo");
      const alcohol = c.some((s) => s.id === "alcohol");
      const sev: Severity = (opioid && (benzo || alcohol)) || (benzo && alcohol) ? "severe" : "moderate";
      add({ rule: "cns", severity: sev, members: ids(c), organs: ["brain", "lungs"] });
    },
  },
  {
    id: "tripleWhammy",
    name: "triple whammy (kidney)",
    run: ({ subs, add }) => {
      const r = subs.filter((s) => s.raas);
      const d = subs.filter((s) => s.diuretic);
      const n = subs.filter((s) => s.nsaid);
      if (r.length && d.length && n.length) add({ rule: "tripleWhammy", severity: "severe", members: ids([...r, ...d, ...n]), organs: ["kidneys"] });
      else if (r.length && n.length) add({ rule: "tripleWhammy", severity: "moderate", members: ids([...r, ...n]), organs: ["kidneys"] });
    },
  },
  {
    id: "potassiumHigh",
    name: "potassium stack",
    run: ({ subs, add }) => {
      const k = subs.filter((s) => s.kUp);
      if (k.length < 2) return;
      const supplementOrSparing = k.some((s) => s.id === "potassium" || s.id === "spironolactone");
      add({ rule: "potassiumHigh", severity: supplementOrSparing ? "severe" : "moderate", members: ids(k), organs: ["heart", "kidneys"] });
    },
  },
  {
    id: "potassiumLowDigoxin",
    name: "low potassium with digoxin",
    run: ({ subs, add }) => {
      const dig = subs.find((s) => s.id === "digoxin");
      const low = subs.filter((s) => s.kDown);
      if (dig && low.length) add({ rule: "potassiumLowDigoxin", severity: "severe", members: ids([dig, ...low]), organs: ["heart"] });
    },
  },
  {
    id: "hypoglycaemia",
    name: "blood sugar stack",
    run: ({ subs, add }) => {
      const g = subs.filter((s) => s.glucoseDown);
      if (g.length < 2) return;
      const strong = g.filter((s) => s.glucoseDown === 2).length;
      const sev: Severity = strong >= 2 ? "severe" : strong === 1 ? "moderate" : "mild";
      add({ rule: "hypoglycaemia", severity: sev, members: ids(g), organs: ["pancreas", "brain"] });
    },
  },
  {
    id: "anticholinergic",
    name: "anticholinergic burden (ACB)",
    run: ({ subs, add }) => {
      const a = subs.filter((s) => s.acb);
      const total = a.reduce((n, s) => n + (s.acb ?? 0), 0);
      // ACB >= 3 is clinically relevant (Boustani 2008; Fox 2011, each point raises cognitive risk).
      if (total < 3 || a.length < 2) return;
      add({ rule: "anticholinergic", severity: total >= 6 ? "severe" : "moderate", members: ids(a), organs: ["brain", "eyes", "bladder"], detail: { score: total } });
    },
  },
  {
    id: "liver",
    name: "liver load",
    run: ({ subs, add }) => {
      const h = subs.filter((s) => s.hepatotoxic);
      if (h.length < 2) return;
      const sev: Severity = h.some((s) => s.id === "alcohol") && h.some((s) => s.id === "acetaminophen") ? "moderate" : h.length >= 3 ? "moderate" : "mild";
      add({ rule: "liver", severity: sev, members: ids(h), organs: ["liver"] });
    },
  },
  {
    id: "bpStack",
    name: "blood pressure stack",
    run: ({ subs, add }) => {
      const b = subs.filter((s) => s.bpDown);
      if (b.length < 3) return;
      add({ rule: "bpStack", severity: "mild", members: ids(b), organs: ["heart", "brain"] });
    },
  },
  {
    id: "nitratePde5",
    name: "nitrate + PDE5 inhibitor",
    run: ({ subs, add }) => {
      const n = subs.filter((s) => s.nitrate);
      const p = subs.filter((s) => s.pde5);
      if (n.length && p.length) add({ rule: "nitratePde5", severity: "severe", members: ids([...n, ...p]), organs: ["heart", "brain"] });
    },
  },
  {
    id: "disulfiram",
    name: "alcohol reaction",
    run: ({ subs, add }) => {
      const d = subs.filter((s) => s.disulfiram);
      const alc = subs.find((s) => s.id === "alcohol");
      if (d.length && alc) add({ rule: "disulfiram", severity: "severe", members: ids([...d, alc]), organs: ["stomach", "heart"] });
    },
  },
  {
    id: "methotrexateClearance",
    name: "methotrexate clearance",
    run: ({ subs, add }) => {
      const m = subs.find((s) => s.id === "methotrexate");
      const p = subs.filter((s) => s.nsaid || s.id === "aspirin" || s.id === "cotrimoxazole");
      if (m && p.length) add({ rule: "methotrexateClearance", severity: "severe", members: ids([m, ...p]), organs: ["kidneys", "blood", "liver"] });
    },
  },
  {
    id: "cypInhibition",
    name: "CYP450 inhibition",
    run: ({ subs, add, log }) => {
      for (const perp of subs) {
        for (const [enzyme, strength] of Object.entries(perp.cyp?.inh ?? {}) as [Enzyme, string][]) {
          for (const victim of subs) {
            if (victim === perp || !victim.cyp?.sub?.includes(enzyme) || victim.prodrugOf === enzyme) continue;
            const sev: Severity = victim.nti ? "severe" : strength === "strong" ? "moderate" : "mild";
            log("MATCH", `CYP${enzyme}: ${perp.name} (${strength} inhibitor) slows ${victim.name}${victim.nti ? " [narrow range]" : ""}`);
            add({ rule: "cypInhibition", severity: sev, members: [perp.id, victim.id], organs: ["liver", ...victimOrgans(victim)], detail: { enzyme, perpetrator: perp.id, victim: victim.id } });
          }
        }
      }
    },
  },
  {
    id: "prodrugBlocked",
    name: "prodrug activation blocked",
    run: ({ subs, add, log }) => {
      for (const victim of subs) {
        if (!victim.prodrugOf) continue;
        for (const perp of subs) {
          const strength = perp.cyp?.inh?.[victim.prodrugOf];
          if (perp === victim || !strength) continue;
          log("MATCH", `CYP${victim.prodrugOf}: ${perp.name} blocks activation of ${victim.name}`);
          add({ rule: "prodrugBlocked", severity: "moderate", members: [perp.id, victim.id], organs: ["liver"], detail: { enzyme: victim.prodrugOf, perpetrator: perp.id, victim: victim.id } });
        }
      }
    },
  },
  {
    id: "cypInduction",
    name: "CYP450 induction",
    run: ({ subs, add, log }) => {
      for (const perp of subs) {
        for (const enzyme of Object.keys(perp.cyp?.ind ?? {}) as Enzyme[]) {
          for (const victim of subs) {
            if (victim === perp || !victim.cyp?.sub?.includes(enzyme)) continue;
            log("MATCH", `CYP${enzyme}: ${perp.name} speeds up clearance of ${victim.name}`);
            add({ rule: "cypInduction", severity: victim.nti || victim.bleed === "anticoagulant" ? "severe" : "moderate", members: [perp.id, victim.id], organs: ["liver"], detail: { enzyme, perpetrator: perp.id, victim: victim.id } });
          }
        }
      }
    },
  },
  {
    id: "chelation",
    name: "binding in the gut",
    run: ({ subs, add }) => {
      const binders = subs.filter((s) => s.binder);
      const bound = subs.filter((s) => s.bindable);
      for (const v of bound) for (const b of binders) add({ rule: "chelation", severity: "moderate", members: [b.id, v.id], organs: ["stomach"], detail: { perpetrator: b.id, victim: v.id } });
    },
  },
  {
    id: "vitaminK",
    name: "vitamin K and warfarin",
    run: ({ subs, add }) => {
      const w = subs.find((s) => s.id === "warfarin");
      const k = subs.filter((s) => s.vitK);
      if (w && k.length) add({ rule: "vitaminK", severity: "mild", members: ids([w, ...k]), organs: ["blood"] });
    },
  },
];

function victimOrgans(v: Substance): Organ[] {
  if (v.bleed === "anticoagulant") return ["blood"];
  if (v.class === "Statin") return [];
  if (v.qt) return ["heart"];
  if (v.cns) return ["brain"];
  if (v.glucoseDown) return ["pancreas"];
  if (v.id === "theophylline") return ["heart", "brain"];
  return [];
}

export const RULE_COUNT = RULES.length;

/** Map findings onto 0..3 risk axes for the radar. */
function scoreAxes(findings: Finding[], acbTotal: number): Record<Axis, number> {
  const s = Object.fromEntries(AXES.map((a) => [a, 0])) as Record<Axis, number>;
  const bump = (a: Axis, sev: Severity) => (s[a] = Math.max(s[a], SEV_RANK[sev]));
  for (const f of findings) {
    switch (f.rule) {
      case "bleeding":
      case "giBleed":
      case "vitaminK":
        bump("bleeding", f.severity);
        break;
      case "qt":
      case "nitratePde5":
      case "potassiumLowDigoxin":
        bump("heart", f.severity);
        break;
      case "serotonin":
        bump("serotonin", f.severity);
        break;
      case "cns":
        bump("sedation", f.severity);
        break;
      case "tripleWhammy":
      case "methotrexateClearance":
        bump("kidney", f.severity);
        break;
      case "potassiumHigh":
        bump("potassium", f.severity);
        break;
      case "hypoglycaemia":
        bump("sugar", f.severity);
        break;
      case "liver":
      case "disulfiram":
        bump("liver", f.severity);
        break;
      case "cypInhibition":
      case "cypInduction":
      case "prodrugBlocked":
        bump("liver", f.severity === "severe" ? "moderate" : "mild");
        if (f.organs.includes("blood")) bump("bleeding", f.severity);
        if (f.organs.includes("heart")) bump("heart", f.severity);
        break;
      default:
        break;
    }
  }
  s.anticholinergic = acbTotal >= 6 ? 3 : acbTotal >= 3 ? 2 : acbTotal >= 1 ? 1 : 0;
  return s;
}

/** Resolve names (brands, generics, foods) and run every rule. */
export function analyse(inputs: string[], now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now())): EngineResult {
  const t0 = now();
  const log: LogLine[] = [];
  const say = (level: LogLine["level"], text: string) => log.push({ t: now() - t0, level, text });
  say("INFO", `engine start · ${RULES.length} rules · ${ENZYMES.length} CYP450 enzymes`);

  const substances: Substance[] = [];
  const unknown: string[] = [];
  for (const raw of inputs) {
    const s = findSubstance(raw);
    if (!s) {
      unknown.push(raw);
      say("WARN", `resolve "${raw}" → not in knowledge base`);
    } else if (substances.some((x) => x.id === s.id)) {
      say("WARN", `resolve "${raw}" → ${s.name} (already listed: same ingredient twice)`);
      if (!substances.some((x) => x.id === `${s.id}#dup`)) substances.push({ ...s, id: `${s.id}#dup`, name: `${s.name} (2nd product)` });
    } else {
      substances.push(s);
      say("INFO", `resolve "${raw}" → ${s.name} · ${s.class}`);
    }
  }

  const findings: Finding[] = [];
  const seen = new Set<string>();
  for (const rule of RULES) {
    const before = findings.length;
    const ts = now();
    rule.run({
      subs: substances,
      log: say,
      add: (f) => {
        const key = `${f.rule}:${[...f.members].sort().join(",")}:${f.detail?.enzyme ?? ""}`;
        if (seen.has(key)) return;
        seen.add(key);
        findings.push(f);
      },
    });
    for (const f of findings.slice(before)) {
      if (f.rule !== "cypInhibition" && f.rule !== "cypInduction" && f.rule !== "prodrugBlocked") {
        say("MATCH", `${rule.name}: ${names(substances.filter((s) => f.members.includes(s.id)))} → ${f.severity.toUpperCase()}`);
      }
    }
    if (findings.length === before) say("OK", `${rule.name} · clear · ${(now() - ts).toFixed(2)} ms`);
  }

  // Same ingredient twice (e.g. Panadol + Calpol) is a dose problem, not a class question.
  const dups = substances.filter((s) => s.id.endsWith("#dup"));
  for (const d of dups) {
    const base = d.id.replace("#dup", "");
    findings.push({ rule: "duplicate", severity: base === "acetaminophen" ? "severe" : "moderate", members: [base, d.id], organs: base === "acetaminophen" ? ["liver"] : [] });
    say("MATCH", `same ingredient twice: ${d.name.replace(" (2nd product)", "")} → ${base === "acetaminophen" ? "SEVERE" : "MODERATE"}`);
  }

  findings.sort((a, b) => SEV_RANK[b.severity] - SEV_RANK[a.severity]);
  const acbTotal = substances.reduce((n, s) => n + (s.acb ?? 0), 0);
  const scores = scoreAxes(findings, acbTotal);
  const ms = now() - t0;
  say("OK", `done · ${findings.length} finding${findings.length === 1 ? "" : "s"} · ACB ${acbTotal} · ${ms.toFixed(2)} ms`);
  return { substances, unknown, findings, scores, acbTotal, log, ms, rulesEvaluated: RULES.length };
}

/** Highest severity overall, or "none". */
export function overall(findings: Finding[]): Severity | "none" {
  return findings[0]?.severity ?? "none";
}

/** Pairwise edges for the interaction network (each finding links all its members). */
export function edges(findings: Finding[]): { a: string; b: string; severity: Severity; rules: RuleId[] }[] {
  const map = new Map<string, { a: string; b: string; severity: Severity; rules: RuleId[] }>();
  for (const f of findings) {
    for (let i = 0; i < f.members.length; i++) {
      for (let j = i + 1; j < f.members.length; j++) {
        const [a, b] = [f.members[i]!, f.members[j]!].sort();
        const k = `${a}|${b}`;
        const e = map.get(k);
        if (!e) map.set(k, { a: a!, b: b!, severity: f.severity, rules: [f.rule] });
        else {
          if (SEV_RANK[f.severity] > SEV_RANK[e.severity]) e.severity = f.severity;
          if (!e.rules.includes(f.rule)) e.rules.push(f.rule);
        }
      }
    }
  }
  return [...map.values()];
}
