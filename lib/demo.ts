/**
 * Demo mode: a clearly marked sample profile with example checks and a voice
 * history that shows the trend alert. Every record carries `sample: true`, and
 * the UI labels it as sample data, so it can never be mistaken for a real result.
 */
import type { Lang } from "./i18n";
import type { CheckResponse, VoiceAiResult, VoiceFeatures } from "./gemini/schemas";
import { newId } from "./store/ops";
import type { MedicineCheck, Profile, VoiceSession } from "./store/schema";

const DAY = 24 * 60 * 60 * 1000;

export const SAMPLE_MEDICINES = ["Panadol", "Coumadin", "Brufen"];

const SAMPLE_SOURCE = "Sample data for demonstration (not a real label lookup)";

function sampleCheck(lang: Lang): CheckResponse {
  const ur = lang === "ur";
  return {
    truncated: false,
    labels: [
      { ingredient: "acetaminophen", found: true, title: "Acetaminophen (sample)", sections: ["Warnings"] },
      { ingredient: "warfarin", found: true, title: "Warfarin (sample)", sections: ["Boxed warning", "Drug interactions"] },
      { ingredient: "ibuprofen", found: true, title: "Ibuprofen (sample)", sections: ["Warnings", "Drug interactions"] },
    ],
    pairs: [
      {
        pair: ["ibuprofen", "warfarin"],
        status: "interaction_found",
        severity: "severe",
        explanation: ur
          ? "نمونہ: لیبل کہتا ہے کہ ibuprofen جیسی درد کی دوائیں warfarin کے ساتھ خون بہنے کا خطرہ بڑھا سکتی ہیں۔"
          : "Sample: the label says pain relievers like ibuprofen can raise the risk of bleeding when used with warfarin.",
        evidenceQuote: "Sample quote: NSAIDs may increase the risk of bleeding when used with anticoagulants.",
        source: SAMPLE_SOURCE,
        advice: ur ? "براہِ کرم اپنے فارماسسٹ یا ڈاکٹر سے تصدیق کریں۔" : "Please confirm with your pharmacist or doctor.",
      },
      {
        pair: ["acetaminophen", "warfarin"],
        status: "interaction_found",
        severity: "moderate",
        explanation: ur
          ? "نمونہ: لیبل کے مطابق acetaminophen کی زیادہ مقدار INR بڑھا سکتی ہے، اس لیے نگرانی کی ضرورت ہو سکتی ہے۔"
          : "Sample: the label says larger amounts of acetaminophen may raise the INR, so monitoring may be needed.",
        evidenceQuote: "Sample quote: Acetaminophen at higher doses may increase the INR.",
        source: SAMPLE_SOURCE,
        advice: ur ? "براہِ کرم اپنے فارماسسٹ یا ڈاکٹر سے تصدیق کریں۔" : "Please confirm with your pharmacist or doctor.",
      },
      {
        pair: ["acetaminophen", "ibuprofen"],
        status: "none_found_in_labels",
        severity: "unknown",
        explanation: ur
          ? "جانچے گئے لیبلز میں کوئی تعامل نہیں ملا۔ اس کا مطلب یہ نہیں کہ کوئی تعامل نہیں ہے۔"
          : "No interaction found in the labels checked. This does not mean there is none.",
        evidenceQuote: "",
        source: SAMPLE_SOURCE,
        advice: ur ? "براہِ کرم اپنے فارماسسٹ یا ڈاکٹر سے تصدیق کریں۔" : "Please confirm with your pharmacist or doctor.",
      },
    ],
    foodNotes: [
      {
        ingredient: "warfarin",
        topic: "food",
        note: ur
          ? "نمونہ: لیبل کہتا ہے کہ وٹامن K والی غذاؤں میں بڑی تبدیلیاں warfarin کے اثر کو بدل سکتی ہیں۔"
          : "Sample: the label says big changes in foods rich in vitamin K can change how warfarin works.",
        evidenceQuote: "Sample quote: Large changes in vitamin K intake may affect warfarin therapy.",
        source: SAMPLE_SOURCE,
      },
    ],
  };
}

function features(day: number, jitter: number, shimmer: number, hnr: number): VoiceFeatures {
  return {
    sampleRate: 48000,
    durationSec: 10,
    voicedDurationSec: 9.6,
    f0MeanHz: 205 + day * 0.05,
    f0SdHz: 2.1,
    f0MinHz: 199,
    f0MaxHz: 212,
    jitterLocalPct: jitter,
    shimmerLocalPct: shimmer,
    hnrDb: hnr,
    rmsDbfs: -21,
    peakDbfs: -8,
    snrDb: 38,
    periodsUsed: 1950,
  };
}

function sampleExplanation(lang: Lang, f: VoiceFeatures): VoiceAiResult {
  const ur = lang === "ur";
  return {
    summary: ur
      ? "نمونہ: یہ مثال کی پیمائش ہے۔ پچ مستحکم ہے اور اعداد موٹے اندازے کے قریب ہیں۔"
      : "Sample: these are example measurements. The pitch is steady and the numbers are near the rough guides.",
    observations: [
      {
        feature: "Jitter (local)",
        value: `${f.jitterLocalPct.toFixed(2)} %`,
        meaning: ur ? "نمونہ: ہر چکر کے وقت میں معمولی فرق۔" : "Sample: small differences in the timing of each cycle.",
      },
      {
        feature: "Shimmer (local)",
        value: `${f.shimmerLocalPct.toFixed(2)} %`,
        meaning: ur ? "نمونہ: ہر چکر کی بلندی میں معمولی فرق۔" : "Sample: small differences in the loudness of each cycle.",
      },
    ],
    recordingQuality: "good",
    suggestedNextSteps: [ur ? "نمونہ: اسی کمرے میں دوبارہ ریکارڈ کر کے موازنہ کریں۔" : "Sample: record again in the same room to compare."],
    disclaimer: ur ? "یہ نمونہ ڈیٹا ہے، طبی مشورہ یا تشخیص نہیں۔" : "This is sample data, not medical advice or a diagnosis.",
  };
}

export function makeDemoProfile(lang: Lang, now = Date.now()): Profile {
  // Six sessions over six weeks: steady at first, then jitter drifts upwards (shows the trend alert).
  const plan: [number, number, number, number][] = [
    [-42, 0.42, 2.6, 22.5],
    [-35, 0.45, 2.7, 22.1],
    [-28, 0.43, 2.6, 22.4],
    [-21, 0.62, 2.8, 21.6],
    [-12, 0.81, 3.0, 21.0],
    [-2, 1.05, 3.1, 20.4],
  ];
  const voiceSessions: VoiceSession[] = plan.map(([d, j, s, h]) => {
    const f = features(d, j, s, h);
    return {
      id: newId(),
      createdAt: now + d * DAY,
      features: f,
      quality: "good",
      userNote: "",
      result: sampleExplanation(lang, f),
      spectrum: null,
      language: lang,
      sample: true,
    };
  });
  const check: MedicineCheck = {
    id: newId(),
    createdAt: now - 3 * DAY,
    medicines: [
      { input: "Panadol", status: "resolved", ingredients: ["acetaminophen"] },
      { input: "Coumadin", status: "resolved", ingredients: ["warfarin"] },
      { input: "Brufen", status: "resolved", ingredients: ["ibuprofen"] },
    ],
    result: sampleCheck(lang),
    language: lang,
    sample: true,
  };
  return {
    id: newId(),
    name: lang === "ur" ? "نمونہ: عائشہ" : "Sample: Ayesha",
    ageGroup: "older",
    medicines: SAMPLE_MEDICINES,
    voiceSessions,
    checks: [check],
    conversations: [],
    createdAt: now,
    demo: true,
  };
}
