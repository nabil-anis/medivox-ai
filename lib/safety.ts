/**
 * Safety helpers shared by the chat and the result checks.
 */

const EMERGENCY_PATTERNS: RegExp[] = [
  /chest\s+(pain|pressure|tightness|hurts?)/i,
  /(trouble|difficulty|hard|struggling|can'?t|cannot|unable to)\s+(to\s+)?breath/i,
  /short(ness)?\s+of\s+breath/i,
  /not\s+breathing/i,
  /over\s?dos(e|ed|ing)/i,
  /took\s+(too\s+many|a\s+lot\s+of|the\s+whole)\s+(pills|tablets|bottle)/i,
  /poison(ed|ing)?/i,
  /(heart\s+attack|stroke|seizure|unconscious|passed\s+out|fainted)/i,
  /face\s+(is\s+)?droop/i,
  /severe\s+(bleeding|allergic|reaction)/i,
  /anaphyla/i,
  /(suicid|kill\s+myself|end\s+my\s+life|self[-\s]?harm)/i,
];

/** Urdu phrases: chest pain, breathing trouble, overdose / too many pills, poison, unconscious, suicide. */
const EMERGENCY_PATTERNS_UR: RegExp[] = [
  /سینے (میں|کا) (درد|دباؤ)/,
  /سانس (لینے میں )?(مشکل|دشواری|نہیں آ|رک|پھول)/,
  /(زیادہ|بہت سی) (گولیاں|دوائیں|دوا) (کھا|لے)/,
  /اوور ?ڈوز/,
  /زہر/,
  /بے ہوش/,
  /(دل کا دورہ|فالج کا حملہ|دورہ پڑ)/,
  /(خودکشی|خود کو (مار|نقصان))/,
];

/** Roman Urdu (Urdu written in Latin letters), as people type and speak it in Pakistan. */
const EMERGENCY_PATTERNS_ROMAN: RegExp[] = [
  /(seen[ae]|sine|chhati|chaati) (mein|me|main|mai) (dard|dabao|jalan)/i,
  /saa?ns (lene )?(mein |me )?(mushkil|dikkat|takleef|nahi aa|ruk|phool)/i,
  /saa?ns nahi? (aa|le)/i,
  /(bohat|bahut|zyada|ziada|saari|sari) (si |sari )?(goliyan|goliya|dawai|dawaiyan|tablets?) (kha|le) (li|lee|liye|lein)/i,
  /zeh(e)?r (kha|pi|pee)/i,
  /(be ?hosh|behosh)/i,
  /(dil ka daura|heart attack|falij|faalij|daura par)/i,
  /(khud ?kushi|apni jaan|khud ko (maar|nuqsan|nuksan))/i,
  /(khoon|khun) (bohat|bahut|bilkul)? ?(beh|nikal|band nahi)/i,
];

export function detectEmergency(text: string): boolean {
  return EMERGENCY_PATTERNS.some((p) => p.test(text)) || EMERGENCY_PATTERNS_UR.some((p) => p.test(text)) || EMERGENCY_PATTERNS_ROMAN.some((p) => p.test(text));
}

const EMERGENCY_MESSAGE_UR =
  "**یہ ہنگامی صورتحال ہو سکتی ہے۔ براہِ کرم ابھی ایمرجنسی سروسز سے رابطہ کریں یا قریبی ہسپتال جائیں۔** " +
  "پاکستان میں ریسکیو 1122 پر کال کریں (یا ایدھی ایمبولینس کے لیے 115)۔ " +
  "اگر کسی نے زیادہ دوا یا زہر کھا لیا ہو تو دوا کا پیکٹ ساتھ لے جائیں۔ علامات بگڑنے کا انتظار نہ کریں۔\n\n";

export function emergencyMessage(lang: "en" | "ur" = "en"): string {
  return lang === "ur" ? EMERGENCY_MESSAGE_UR : EMERGENCY_MESSAGE;
}

export const EMERGENCY_MESSAGE =
  "**This could be an emergency. Please contact emergency services or go to the nearest hospital right now.** " +
  "In Pakistan, call Rescue 1122 (or 115 for Edhi ambulance). Elsewhere, call your local emergency number. " +
  "If someone may have taken an overdose or poison, bring the medicine packet with you. Do not wait for symptoms to get worse.\n\n";

/**
 * Names of specific diseases or conditions. The voice result must never name
 * one, so a sentence containing one is removed. Generic words such as
 * "diagnosis" are allowed, because the disclaimer says "this is not a diagnosis".
 */
const DISEASE_NAMES =
  /\b(parkinson'?s?|alzheimer'?s?|dementia|cancers?|tumou?rs?|carcinoma|laryngitis|vocal (cord |fold )?(nodules?|polyps?|cysts?|paralysis)|nodules?|polyps?|amyotrophic|ALS|multiple sclerosis|strokes?|depression|anxiety disorder|covid(-19)?|asthma|copd|pneumonia|bronchitis|dysphonia|spasmodic|reflux|GERD|LPR|palsy|diabetes|hypothyroid(ism)?|hyperthyroid(ism)?|huntington'?s?|myasthenia|tremor disorder)\b/i;

/** Sentences that suggest the user has some condition, even without naming it. */
const SUSPICION =
  /\b(you (may|might|could|probably|likely) have|signs? of|symptoms? of|indicat(e|es|ive of)|consistent with|suggest(s|ive of)?|points? to|risk of)\b[^.!?]*\b(condition|disease|disorder|illness|pathology|problem with your)\b/i;

/** Urdu names of conditions that must never appear in a voice result. */
const DISEASE_NAMES_UR = /(پارکنسن|الزائمر|کینسر|سرطان|رسولی|فالج|ڈپریشن|دمہ|نمونیا|برونکائٹس|ذیابیطس|تھائیرائیڈ|لیرنجائٹس|کووڈ|گلے کی بیماری|آواز کی بیماری)/;

/** Urdu: "signs of / may have ... disease (بیماری) or condition". */
const SUSPICION_UR = /(علامت|ہو سکتی ہے|ہو سکتا ہے|ظاہر کرت)[^۔.!؟?]*(بیماری|مرض|عارضہ)/;

export function containsDiagnosisLanguage(text: string): boolean {
  return DISEASE_NAMES.test(text) || SUSPICION.test(text) || DISEASE_NAMES_UR.test(text) || SUSPICION_UR.test(text);
}

/** Remove sentences that name a disease or suggest the user has one. */
export function stripDiagnosisSentences(text: string): string {
  return text
    .split(/(?<=[.!?۔؟])\s+/)
    .filter((s) => !containsDiagnosisLanguage(s))
    .join(" ")
    .trim();
}

type Lang = "en" | "ur";

const TEXT = {
  doctor: {
    en: "If you have symptoms, or voice changes that last more than two or three weeks, please see a doctor.",
    ur: "اگر آپ کو کوئی علامات ہیں، یا آواز میں تبدیلی دو تین ہفتوں سے زیادہ رہے، تو براہِ کرم ڈاکٹر سے ملیں۔",
  },
  pharmacist: {
    en: "Please confirm with a doctor or pharmacist before making any decision about your medicines.",
    ur: "اپنی دواؤں کے بارے میں کوئی بھی فیصلہ کرنے سے پہلے براہِ کرم ڈاکٹر یا فارماسسٹ سے تصدیق کریں۔",
  },
  noneFound: {
    en: "No interaction found in the labels checked. This does not mean there is none.",
    ur: "جانچے گئے لیبلز میں کوئی تعامل نہیں ملا۔ اس کا مطلب یہ نہیں کہ کوئی تعامل نہیں ہے۔",
  },
} as const;

export const DOCTOR_ADVICE = TEXT.doctor.en;
export const PHARMACIST_ADVICE = TEXT.pharmacist.en;
export const NONE_FOUND_TEXT = TEXT.noneFound.en;

export const doctorAdvice = (lang: Lang = "en") => TEXT.doctor[lang];
export const pharmacistAdvice = (lang: Lang = "en") => TEXT.pharmacist[lang];
export const noneFoundText = (lang: Lang = "en") => TEXT.noneFound[lang];

/** Does the text already point the reader to a doctor or pharmacist? */
export function mentionsProfessional(text: string): boolean {
  return /doctor|pharmacist|ڈاکٹر|فارماسسٹ|معالج/i.test(text);
}

/** Medicine replies must never say a combination is "safe" ("safety" is fine). Urdu: محفوظ. */
export function containsSafeClaim(text: string): boolean {
  return /\bsafe(ly|r|st)?\b/i.test(text) || /محفوظ/.test(text);
}
