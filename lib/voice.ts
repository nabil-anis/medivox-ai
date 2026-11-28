import "server-only";
import { generateJson } from "./gemini/client";
import { buildVoicePrompt, formatVoiceValues, voiceSystemPrompt } from "./gemini/prompts";
import { voiceAiResultSchema, type VoiceAiResult, type VoiceRequest } from "./gemini/schemas";
import { containsDiagnosisLanguage, doctorAdvice, mentionsProfessional, stripDiagnosisSentences } from "./safety";

const TEXT = {
  disclaimer: {
    en: "MediVox is an educational wellness screen, not medical advice or a diagnosis. Microphones and rooms change these numbers.",
    ur: "میڈی ووکس ایک تعلیمی عمومی جانچ ہے، طبی مشورہ یا تشخیص نہیں۔ مائیکروفون اور کمرہ ان اعداد کو بدل دیتے ہیں۔",
  },
  summary: {
    en: "Here is a plain-language explanation of your measurements.",
    ur: "یہ آپ کی پیمائش کی آسان وضاحت ہے۔",
  },
  repeat: {
    en: "If you want to compare, repeat the recording in the same quiet room with the microphone at the same distance.",
    ur: "موازنہ کرنا ہو تو اسی خاموش کمرے میں، مائیکروفون اتنے ہی فاصلے پر رکھ کر دوبارہ ریکارڈ کریں۔",
  },
} as const;

export const DEFAULT_DISCLAIMER = TEXT.disclaimer.en;

/**
 * Make the AI answer safe and faithful to the measurements:
 * - values are replaced by the app's own numbers (the AI cannot invent measurements);
 * - recordingQuality is the app's own rating;
 * - any sentence naming a disease is removed (English and Urdu);
 * - a disclaimer and, when the user mentions symptoms, doctor advice are always present.
 */
export function finalizeVoiceResult(ai: VoiceAiResult, req: VoiceRequest): VoiceAiResult {
  const lang = req.language ?? "en";
  const values = formatVoiceValues(req.features);
  const seen = new Set<string>();
  const observations = ai.observations
    .filter((o) => {
      if (seen.has(o.feature)) return false;
      seen.add(o.feature);
      return true;
    })
    .map((o) => ({ feature: o.feature, value: values[o.feature] ?? o.value, meaning: stripDiagnosisSentences(o.meaning) }))
    .filter((o) => o.meaning.length > 0);

  let steps = ai.suggestedNextSteps.map(stripDiagnosisSentences).filter((s) => s.length > 0);
  if (req.userNote.trim() && !steps.some(mentionsProfessional)) steps = [...steps, doctorAdvice(lang)];
  if (!steps.length) steps = [TEXT.repeat[lang]];

  const summary = stripDiagnosisSentences(ai.summary) || TEXT.summary[lang];
  const disclaimer = ai.disclaimer && !containsDiagnosisLanguage(ai.disclaimer) ? ai.disclaimer : TEXT.disclaimer[lang];

  return { summary, observations, recordingQuality: req.quality, suggestedNextSteps: steps.slice(0, 5), disclaimer };
}

export async function explainVoice(req: VoiceRequest): Promise<VoiceAiResult> {
  const ai = await generateJson({
    system: voiceSystemPrompt(req.language ?? "en"),
    parts: [{ text: buildVoicePrompt(req.features, req.quality, req.userNote) }],
    schema: voiceAiResultSchema,
    temperature: 0.3,
    // An answer that names a disease is treated as invalid and retried once.
    validate: (v) => {
      const all = [v.summary, ...v.observations.map((o) => o.meaning), ...v.suggestedNextSteps].join(" ");
      if (containsDiagnosisLanguage(all)) throw new Error("diagnosis language");
    },
  });
  // finalizeVoiceResult also strips any remaining disease names, sentence by sentence.
  return finalizeVoiceResult(ai, req);
}
