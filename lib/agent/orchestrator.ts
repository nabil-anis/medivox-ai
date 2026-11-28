import "server-only";
import { AppError } from "../errors";
import { generateJson, synthesizeSpeech } from "../gemini/client";
import type { CheckResponse, PairResult, Severity } from "../gemini/schemas";
import { identifyMedicines } from "../identify";
import { checkMedicines } from "../medicines";
import { normalizeIngredients } from "../openfda/synonyms";
import { base64ToBytes, bytesToBase64, parseWavHeader, pcm16ToWav } from "../audio/wav";
import { LIMITS } from "../limits";
import { containsDiagnosisLanguage, containsSafeClaim, detectEmergency, emergencyMessage, mentionsProfessional, pharmacistAdvice, stripDiagnosisSentences } from "../safety";
import { isReplyLanguage, languageInfo } from "./languages";
import { buildReplyText, buildUnderstandText, replySystemPrompt, UNDERSTAND_SYSTEM_PROMPT } from "./prompts";
import {
  agentReplySchema,
  understandingSchema,
  type AgentMedicine,
  type AgentReply,
  type AgentRequest,
  type AgentResponse,
  type AgentState,
  type Comparison,
  type ToolCall,
  type Understanding,
} from "./schemas";

/* ================================================================== */
/* Pure helpers (unit-tested)                                         */
/* ================================================================== */

const RANK: Record<Severity | "none", number> = { none: 0, unknown: 1, mild: 2, moderate: 3, severe: 4 };

export function highestOf(pairs: PairResult[]): Severity | "none" {
  return pairs.filter((p) => p.status === "interaction_found").reduce<Severity | "none">((acc, p) => (RANK[p.severity] > RANK[acc] ? p.severity : acc), "none");
}

const clean = (s: string) => s.trim().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} .,'()/+%-]/gu, "").slice(0, LIMITS.medicineNameChars);

/** Contextual memory: add newly mentioned medicines without duplicates (newest last, max 8). */
export function mergeMedicines(known: AgentMedicine[], names: string[]): AgentMedicine[] {
  const out = [...known];
  for (const raw of names) {
    const name = clean(raw);
    if (!name) continue;
    if (out.some((m) => m.name.toLowerCase() === name.toLowerCase())) continue;
    out.push({ name, ingredients: [], status: "unknown" });
  }
  return out.slice(-8);
}

export function mergeFacts(known: string[], facts: string[]): string[] {
  const out = [...known];
  for (const f of facts.map((x) => x.trim()).filter(Boolean)) if (!out.some((k) => k.toLowerCase() === f.toLowerCase())) out.push(f.slice(0, 120));
  return out.slice(-8);
}

export interface Plan {
  emergency: boolean;
  /** Medicines to check together (names), when an interaction check should run. */
  check: string[] | null;
  /** For comparisons: what they take now, and the options to compare. */
  compare: { current: string[]; options: string[] } | null;
  usedProfile: boolean;
  /** What is missing, for an intelligent follow-up question. */
  needs: string[];
}

/**
 * Decision logic: which tools to run for this turn. Deterministic, so the
 * safety-critical routing never depends on the model's free text.
 */
export function planTurn(u: Understanding, state: AgentState, profile: AgentRequest["profile"]): Plan {
  const emergency = u.emergency || u.intent === "emergency" || detectEmergency(u.transcript);
  const plan: Plan = { emergency, check: null, compare: null, usedProfile: false, needs: [] };
  if (emergency) return plan;

  const mentioned = u.medicines.map((m) => clean(m.name)).filter(Boolean);
  const profileMeds = profile?.medicines ?? [];

  if (u.intent === "compare_options") {
    const options = u.medicines.filter((m) => m.role === "option").map((m) => clean(m.name));
    let current = u.medicines.filter((m) => m.role === "current").map((m) => clean(m.name));
    if (!current.length) {
      const earlier = state.medicines.map((m) => m.name).filter((n) => !options.some((o) => o.toLowerCase() === n.toLowerCase()));
      current = earlier.length ? earlier : u.usesProfileMedicines || profileMeds.length ? profileMeds : [];
      plan.usedProfile = !earlier.length && current.length > 0;
    }
    if (options.length >= 2 && current.length >= 1) plan.compare = { current: current.slice(0, 3), options: options.slice(0, 3) };
    else if (options.length < 2) plan.needs.push("the alternatives to compare");
    else plan.needs.push("which medicines they already take");
    return plan;
  }

  if (u.intent === "check_interaction" || u.intent === "provide_info" || (u.intent === "ask_about_medicine" && mentioned.length >= 2)) {
    let names = [...mentioned];
    if (u.usesProfileMedicines && profileMeds.length) {
      names = [...names, ...profileMeds];
      plan.usedProfile = true;
    }
    // Contextual memory: "and with aspirin?" combines with medicines discussed earlier.
    if (names.length < 2) {
      for (const m of [...state.medicines].reverse()) {
        if (names.length >= 2) break;
        if (!names.some((n) => n.toLowerCase() === m.name.toLowerCase())) names.unshift(m.name);
      }
    }
    // Still one medicine: offer the profile's usual medicines if there are any.
    if (names.length === 1 && profileMeds.length && u.intent === "check_interaction") {
      names = [...names, ...profileMeds.filter((p) => p.toLowerCase() !== names[0]!.toLowerCase())];
      plan.usedProfile = names.length > 1;
    }
    const unique = names.filter((n, i) => names.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i).slice(0, LIMITS.maxMedicines);
    if (unique.length >= 2) plan.check = unique;
    else if (u.intent !== "provide_info" || mentioned.length) plan.needs.push("the name of the second medicine");
  }
  return plan;
}

/**
 * Rank alternatives: fewest and mildest label interactions first. An option
 * whose labels were missing or unclear counts as unknown risk and is never
 * recommended (missing data is not the same as "no interaction").
 */
export function rankComparison(current: string[], results: { option: string; pairs: PairResult[] }[]): Comparison {
  const options = results.map((r) => {
    const incomplete = r.pairs.length === 0 || r.pairs.some((p) => p.status === "insufficient_data");
    const highest = highestOf(r.pairs);
    return {
      option: r.option,
      highest: incomplete && highest === "none" ? "unknown" : highest,
      interactions: r.pairs.filter((p) => p.status === "interaction_found").length,
      incomplete,
    };
  });
  const rank = (o: (typeof options)[number]) => (o.incomplete ? 10 : RANK[o.highest as Severity | "none"]);
  const sorted = [...options].sort((a, b) => rank(a) - rank(b) || a.interactions - b.interactions);
  const [first, second] = sorted;
  const best = first && !first.incomplete && (!second || rank(first) < rank(second) || first.interactions < second.interactions) ? first.option : null;
  return { current, options: sorted.map((o) => ({ option: o.option, highest: o.highest, interactions: o.interactions })), best };
}

/**
 * Safety layer for the spoken reply: emergency first, no "safe", no diagnosis,
 * always a professional step after a medicine check.
 */
export function finalizeAgentReply(r: AgentReply, opts: { replyLanguage: string; emergency: boolean; checked: boolean; severe: boolean }): AgentReply {
  const lang = opts.replyLanguage;
  const enur = lang === "ur" ? "ur" : "en";
  const scrub = (s: string) =>
    s
      .split(/(?<=[.!?۔؟])\s+/)
      .filter((x) => !containsSafeClaim(x))
      .join(" ")
      .trim();
  let reply = stripDiagnosisSentences(scrub(r.reply)) || scrub(r.reply);
  if (containsDiagnosisLanguage(reply)) reply = stripDiagnosisSentences(reply);
  if (opts.emergency && (lang === "ur" || lang === "en")) {
    const msg = emergencyMessage(enur).replace(/\*\*/g, "").trim();
    if (!reply.includes("1122")) reply = `${msg} ${reply}`.trim();
  }
  let nextSteps = r.nextSteps.map(scrub).filter(Boolean);
  if (opts.checked && !nextSteps.some(mentionsProfessional) && (lang === "ur" || lang === "en")) nextSteps = [...nextSteps, pharmacistAdvice(enur)];
  return {
    reply: reply || (lang === "ur" ? "معذرت، میں دوبارہ کوشش کرتی ہوں۔" : "Sorry, let me try that again."),
    followUpQuestion: scrub(r.followUpQuestion),
    nextSteps: nextSteps.slice(0, 4),
    escalateToProfessional: r.escalateToProfessional || opts.severe,
  };
}

export function chooseReplyLanguage(req: AgentRequest, u: Understanding, state: AgentState): string {
  if (isReplyLanguage(u.requestedReplyLanguage)) return u.requestedReplyLanguage;
  if (req.replyLanguage !== "auto") return req.replyLanguage;
  if (state.replyLanguage) return state.replyLanguage;
  const spoken = u.inputLanguage.toLowerCase().slice(0, 2);
  return isReplyLanguage(spoken) ? spoken : req.uiLanguage;
}

/* ================================================================== */
/* Turn runner                                                        */
/* ================================================================== */

/** The clip must be a real 16-bit mono WAV of at most 30 seconds. */
export function validateClip(b64: string) {
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(b64);
  } catch {
    throw new AppError("bad_request", 400);
  }
  const info = parseWavHeader(bytes);
  if (!info || info.format !== 1 || info.bitsPerSample !== 16 || info.channels !== 1) throw new AppError("bad_request", 400, "Audio must be a 16-bit mono WAV clip.");
  if (info.durationSec > LIMITS.maxAgentAudioSeconds + 1) throw new AppError("payload_too_large", 413);
}

async function resolveNames(names: string[], state: AgentState): Promise<AgentMedicine[]> {
  const known = new Map(state.medicines.filter((m) => m.ingredients.length).map((m) => [m.name.toLowerCase(), m]));
  const todo = names.filter((n) => !known.has(n.toLowerCase()));
  const found = todo.length ? await identifyMedicines({ names: todo, language: "en" }) : [];
  return names.map((n) => {
    const k = known.get(n.toLowerCase());
    if (k) return k;
    const f = found.find((x) => x.input.toLowerCase() === n.toLowerCase());
    return { name: n, ingredients: f?.status === "resolved" ? normalizeIngredients(f.ingredients) : [], status: f?.status === "resolved" ? ("resolved" as const) : ("unknown" as const) };
  });
}

export async function runAgentTurn(req: AgentRequest): Promise<AgentResponse> {
  /* ---- Input layer ---- */
  if (req.audio) validateClip(req.audio.data);
  const understanding = await generateJson({
    system: UNDERSTAND_SYSTEM_PROMPT,
    parts: [
      ...(req.audio ? [{ inlineData: { mimeType: "audio/wav", data: req.audio.data } }] : []),
      { text: buildUnderstandText(req.text ?? null, req.history, req.state) },
    ],
    schema: understandingSchema,
    temperature: 0,
  });
  if (req.text) understanding.transcript = req.text;

  /* ---- Memory ---- */
  let state: AgentState = {
    ...req.state,
    medicines: mergeMedicines(req.state.medicines, understanding.medicines.map((m) => m.name)),
    facts: mergeFacts(req.state.facts, understanding.facts),
    turn: req.state.turn + 1,
  };
  const replyLanguage = chooseReplyLanguage(req, understanding, state);
  if (isReplyLanguage(understanding.requestedReplyLanguage)) state.replyLanguage = understanding.requestedReplyLanguage as AgentState["replyLanguage"];

  /* ---- Action layer (decision logic + tools) ---- */
  const plan = planTurn(understanding, state, req.profile);
  const toolCalls: ToolCall[] = [];
  const toolResults: Record<string, unknown> = {};
  let check: AgentResponse["check"] = null;
  let comparison: Comparison | null = null;
  const needs = [...plan.needs];

  if (plan.emergency) {
    toolCalls.push({ name: "escalate", summary: "Emergency signs detected: Rescue 1122 / nearest hospital" });
    toolResults.emergency = "The user may be in an emergency. Tell them first to call Rescue 1122 or go to the nearest hospital now.";
  }
  if (plan.usedProfile) toolCalls.push({ name: "use_profile_medicines", summary: (req.profile?.medicines ?? []).join(", ") });

  if (plan.check) {
    const meds = await resolveNames(plan.check, state);
    toolCalls.push({ name: "identify_medicines", summary: meds.map((m) => `${m.name} → ${m.ingredients.join(" + ") || "unknown"}`).join("; ") });
    state = { ...state, medicines: state.medicines.map((m) => meds.find((x) => x.name.toLowerCase() === m.name.toLowerCase()) ?? m) };
    const usable = meds.filter((m) => m.ingredients.length);
    const unknown = meds.filter((m) => !m.ingredients.length).map((m) => m.name);
    if (unknown.length) needs.push(`the generic (active ingredient) name of: ${unknown.join(", ")}`);
    if (usable.length >= 2) {
      const result: CheckResponse = await checkMedicines({ language: "en", medicines: usable.map((m) => ({ name: m.name, ingredients: m.ingredients })) }, { foodNotes: false });
      check = { medicines: usable, result };
      state.lastCheck = result.pairs.map((p) => ({ pair: p.pair, status: p.status, severity: p.severity }));
      toolCalls.push({ name: "check_interactions", summary: `openFDA labels: ${result.labels.map((l) => `${l.ingredient}${l.found ? "" : " (no label)"}`).join(", ")}` });
      toolResults.interactionCheck = result.pairs.map((p) => ({ pair: p.pair, status: p.status, severityAiEstimate: p.severity, whatTheLabelSays: p.explanation, quote: p.evidenceQuote }));
    }
  }

  if (plan.compare) {
    const all = await resolveNames([...plan.compare.current, ...plan.compare.options], state);
    const byName = (n: string) => all.find((m) => m.name.toLowerCase() === n.toLowerCase())!;
    const current = plan.compare.current.map(byName).filter((m) => m.ingredients.length);
    const runs = await Promise.all(
      plan.compare.options.map(async (o) => {
        const opt = byName(o);
        if (!opt.ingredients.length || !current.length) return { option: o, pairs: [] as PairResult[] };
        const r = await checkMedicines({ language: "en", medicines: [...current, opt].map((m) => ({ name: m.name, ingredients: m.ingredients })) }, { foodNotes: false });
        return { option: o, pairs: r.pairs.filter((p) => opt.ingredients.includes(p.pair[0]) || opt.ingredients.includes(p.pair[1])) };
      }),
    );
    comparison = rankComparison(current.map((m) => m.name), runs);
    toolCalls.push({ name: "compare_alternatives", summary: comparison.options.map((o) => `${o.option}: ${o.highest}`).join("; ") });
    toolResults.comparison = {
      ...comparison,
      note: "Ranked only by how the official labels describe interactions with what the user already takes. Price and local availability are not known to this app.",
      details: runs,
    };
  }

  /* ---- Intelligence + output layer ---- */
  const severe = !!check && highestOf(check.result.pairs) === "severe";
  const ai = await generateJson({
    system: replySystemPrompt(replyLanguage),
    parts: [{ text: buildReplyText({ transcript: understanding.transcript, intent: understanding.intent, history: req.history, state, profile: req.profile, tools: toolResults, needs }) }],
    schema: agentReplySchema,
    temperature: 0.5,
  });

  /* ---- Safety layer ---- */
  const reply = finalizeAgentReply(ai, { replyLanguage, emergency: plan.emergency, checked: !!check, severe });
  if (reply.followUpQuestion) state.askedQuestions = [...state.askedQuestions, reply.followUpQuestion].slice(-6);

  const escalation: AgentResponse["escalation"] = plan.emergency
    ? { level: "emergency", message: emergencyMessage(req.uiLanguage).replace(/\*\*/g, "").trim() }
    : reply.escalateToProfessional
      ? { level: "professional", message: req.uiLanguage === "ur" ? "براہِ کرم جلد اپنے فارماسسٹ یا ڈاکٹر سے بات کریں۔" : "Please speak to a pharmacist or doctor soon." }
      : null;

  /* ---- Voice synthesis (optional, Gemini TTS) ---- */
  let audio: AgentResponse["audio"] = null;
  if (req.speak) {
    const spoken = [reply.reply, reply.followUpQuestion].filter(Boolean).join(" ");
    const tts = await synthesizeSpeech(spoken, languageInfo(replyLanguage).speech);
    if (tts) audio = { mimeType: "audio/wav", data: bytesToBase64(pcm16ToWav(base64ToBytes(tts.pcmBase64), tts.sampleRate)) };
  }

  return {
    transcript: understanding.transcript,
    intent: plan.emergency ? "emergency" : understanding.intent,
    replyLanguage,
    reply: reply.reply,
    followUpQuestion: reply.followUpQuestion,
    nextSteps: reply.nextSteps,
    escalation,
    toolCalls,
    check,
    comparison,
    state,
    audio,
  };
}
