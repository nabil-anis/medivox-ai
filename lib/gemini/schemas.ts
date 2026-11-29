import { z } from "zod";
import { LIMITS } from "../limits";

// Zod otherwise probes `new Function()` to speed up parsing; the strict Content
// Security Policy forbids eval, so turn that off (validation stays the same).
z.config({ jitless: true });

/** Language the AI should write user-facing text in. Label quotes always stay in English. */
export const languageSchema = z.enum(["en", "ur"]).default("en");

/* ------------------------------------------------------------------ */
/* Chat                                                               */
/* ------------------------------------------------------------------ */

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(LIMITS.chatMessageChars * 4),
});

export const chatRequestSchema = z
  .object({
    messages: z.array(chatMessageSchema).min(1).max(LIMITS.chatHistoryMessages),
    language: languageSchema,
  })
  .refine((v) => v.messages[v.messages.length - 1]?.role === "user", {
    message: "The last message must come from the user.",
  })
  .refine((v) => (v.messages[v.messages.length - 1]?.content.length ?? 0) <= LIMITS.chatMessageChars, {
    message: `Messages can be at most ${LIMITS.chatMessageChars} characters.`,
  });

export type ChatMessage = z.infer<typeof chatMessageSchema>;

/* ------------------------------------------------------------------ */
/* Voice                                                              */
/* ------------------------------------------------------------------ */

const finite = z.number().finite();

export const voiceFeaturesSchema = z.object({
  sampleRate: finite.min(8000).max(192000),
  durationSec: finite.min(0).max(LIMITS.maxAudioSeconds + 5),
  voicedDurationSec: finite.min(0).max(LIMITS.maxAudioSeconds + 5),
  f0MeanHz: finite.min(40).max(1000),
  f0SdHz: finite.min(0).max(500),
  f0MinHz: finite.min(40).max(1000),
  f0MaxHz: finite.min(40).max(1000),
  jitterLocalPct: finite.min(0).max(100),
  shimmerLocalPct: finite.min(0).max(200),
  hnrDb: finite.min(-20).max(60),
  rmsDbfs: finite.min(-150).max(1),
  peakDbfs: finite.min(-150).max(1),
  snrDb: finite.min(-50).max(150).nullable(),
  periodsUsed: z.number().int().min(0).max(100_000),
});

export type VoiceFeatures = z.infer<typeof voiceFeaturesSchema>;

export const recordingQualitySchema = z.enum(["good", "fair", "poor"]);
export type RecordingQuality = z.infer<typeof recordingQualitySchema>;

/** Only numbers and an optional note: voice audio is never uploaded. Unknown keys (e.g. audio) are rejected. */
export const voiceRequestSchema = z
  .object({
    features: voiceFeaturesSchema,
    quality: recordingQualitySchema,
    userNote: z.string().trim().max(LIMITS.voiceNoteChars).optional().default(""),
    language: languageSchema,
  })
  .strict();

export type VoiceRequest = z.infer<typeof voiceRequestSchema>;

/** The measured features Gemini is allowed to talk about. */
export const VOICE_FEATURE_NAMES = [
  "Pitch (F0) mean",
  "Pitch variation",
  "Jitter (local)",
  "Shimmer (local)",
  "Harmonics-to-noise ratio (HNR)",
  "Loudness",
  "Duration",
] as const;

export const voiceAiResultSchema = z.object({
  summary: z.string().min(1).max(1500),
  observations: z
    .array(
      z.object({
        feature: z.enum(VOICE_FEATURE_NAMES),
        value: z.string().max(100),
        meaning: z.string().min(1).max(600),
      }),
    )
    .min(1)
    .max(VOICE_FEATURE_NAMES.length),
  recordingQuality: recordingQualitySchema,
  suggestedNextSteps: z.array(z.string().min(1).max(400)).min(1).max(5),
  disclaimer: z.string().min(1).max(600),
});

export type VoiceAiResult = z.infer<typeof voiceAiResultSchema>;

/* ------------------------------------------------------------------ */
/* Medicines                                                          */
/* ------------------------------------------------------------------ */

const medicineName = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.medicineNameChars)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} .,'()/+%-]*$/u, "Use letters, numbers and simple punctuation only.");

export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Identify medicines from typed names, or from one photo of packets (Gemini vision). */
export const identifyRequestSchema = z.union([
  z.object({
    names: z
      .array(z.string().trim().min(1).max(LIMITS.medicineNameChars).regex(/^[\p{L}\p{N}][\p{L}\p{N} .,'()/+%-]*$/u, "Use letters, numbers and simple punctuation only."))
      .min(1)
      .max(LIMITS.maxMedicines),
    language: languageSchema,
  }).strict(),
  z.object({
    image: z.object({
      mimeType: z.enum(IMAGE_MIME_TYPES),
      data: z.string().min(100).max(LIMITS.maxImageBase64Chars).regex(/^[A-Za-z0-9+/]+={0,2}$/, "Image must be base64."),
    }),
    language: languageSchema,
  }).strict(),
]);

export type IdentifyRequest = z.infer<typeof identifyRequestSchema>;

export const resolveRequestSchema = z.object({
  names: z
    .array(medicineName)
    .min(LIMITS.minMedicines)
    .max(LIMITS.maxMedicines)
    .refine((names) => new Set(names.map((n) => n.toLowerCase())).size === names.length, {
      message: "Each medicine should appear only once.",
    }),
});

export const resolveAiResultSchema = z.object({
  medicines: z.array(
    z.object({
      input: z.string().max(200),
      status: z.enum(["resolved", "unknown"]),
      ingredients: z.array(z.string().min(1).max(80)).max(LIMITS.maxIngredientsPerMedicine),
      note: z.string().max(300).optional(),
    }),
  ),
});

export type ResolveAiResult = z.infer<typeof resolveAiResultSchema>;

/** What Gemini returns when reading a photo of medicine packets. */
export const photoAiResultSchema = z.object({
  medicines: z
    .array(
      z.object({
        nameOnPack: z.string().min(1).max(80),
        status: z.enum(["resolved", "unknown"]),
        ingredients: z.array(z.string().min(1).max(80)).max(LIMITS.maxIngredientsPerMedicine),
      }),
    )
    .max(LIMITS.maxMedicines),
});

export const resolvedMedicineSchema = z.object({
  input: z.string(),
  status: z.enum(["resolved", "unknown"]),
  ingredients: z.array(z.string()),
  note: z.string().optional(),
});

export type ResolvedMedicine = z.infer<typeof resolvedMedicineSchema>;

export const resolveResponseSchema = z.object({ medicines: z.array(resolvedMedicineSchema) });

const ingredientName = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} .,'()/-]*$/u, "Use letters, numbers and simple punctuation only.");

export const checkRequestSchema = z.object({
  language: languageSchema,
  medicines: z
    .array(
      z.object({
        name: medicineName,
        ingredients: z.array(ingredientName).min(1).max(LIMITS.maxIngredientsPerMedicine),
      }),
    )
    .min(LIMITS.minMedicines)
    .max(LIMITS.maxMedicines),
});

export type CheckRequest = z.infer<typeof checkRequestSchema>;

export const pairStatusSchema = z.enum(["interaction_found", "none_found_in_labels", "insufficient_data"]);
/** Spec scale: Mild / Moderate / Severe, plus unknown when no interaction is stated. */
export const severitySchema = z.enum(["severe", "moderate", "mild", "unknown"]);
export type Severity = z.infer<typeof severitySchema>;

/** What Gemini must return for one pair. */
export const pairAiResultSchema = z.object({
  status: pairStatusSchema,
  severity: severitySchema,
  explanation: z.string().min(1).max(1500),
  evidenceQuote: z.string().max(1000),
  quoteFromIngredient: z.string().max(80),
  advice: z.string().min(1).max(600),
});

export type PairAiResult = z.infer<typeof pairAiResultSchema>;

/** The pair result shown to the user (spec section 6). */
export const pairResultSchema = z.object({
  pair: z.tuple([z.string(), z.string()]),
  status: pairStatusSchema,
  severity: severitySchema,
  explanation: z.string(),
  evidenceQuote: z.string(),
  source: z.string(),
  advice: z.string(),
  /** "ai": no FDA label exists for one side (a food, herb or local product), so Gemini's pharmacist knowledge was used. */
  basis: z.enum(["label", "ai"]).optional(),
});

export type PairResult = z.infer<typeof pairResultSchema>;

/** Gemini's general-knowledge answer for a pair with no FDA label (foods, herbs, local products). */
export const aiPairSchema = z.object({
  verdict: z.enum(["avoid_or_caution", "no_known_problem", "unsure"]),
  severity: severitySchema,
  explanation: z.string().min(1).max(500),
  advice: z.string().min(1).max(300),
});

export const labelSummarySchema = z.object({
  ingredient: z.string(),
  found: z.boolean(),
  title: z.string().optional(),
  url: z.string().optional(),
  sections: z.array(z.string()),
  error: z.string().optional(),
});

export type LabelSummary = z.infer<typeof labelSummarySchema>;

/** What Gemini returns when reading one label for food, drink and supplement notes. */
export const foodAiResultSchema = z.object({
  notes: z
    .array(
      z.object({
        topic: z.enum(["food", "drink", "alcohol", "supplement", "herbal", "other"]),
        note: z.string().min(1).max(400),
        evidenceQuote: z.string().min(1).max(600),
      }),
    )
    .max(4),
});

export const foodNoteSchema = z.object({
  ingredient: z.string(),
  topic: z.enum(["food", "drink", "alcohol", "supplement", "herbal", "other"]),
  note: z.string(),
  evidenceQuote: z.string(),
  source: z.string(),
});

export type FoodNote = z.infer<typeof foodNoteSchema>;

export const checkResponseSchema = z.object({
  pairs: z.array(pairResultSchema),
  foodNotes: z.array(foodNoteSchema).default([]),
  labels: z.array(labelSummarySchema),
  truncated: z.boolean(),
});

export type CheckResponse = z.infer<typeof checkResponseSchema>;

/* ------------------------------------------------------------------ */
/* Pharmacist share card                                              */
/* ------------------------------------------------------------------ */

export const shareCardRequestSchema = z
  .object({
    language: languageSchema,
    medicines: z.array(z.string().trim().min(1).max(LIMITS.medicineNameChars)).min(1).max(LIMITS.maxMedicines),
    pairs: z
      .array(
        z.object({
          pair: z.tuple([z.string().max(80), z.string().max(80)]),
          status: pairStatusSchema,
          severity: severitySchema,
        }),
      )
      .max(LIMITS.maxPairs),
  })
  .strict();

export type ShareCardRequest = z.infer<typeof shareCardRequestSchema>;

export const shareCardAiSchema = z.object({
  headline: z.string().min(1).max(200),
  questions: z.array(z.string().min(5).max(220)).min(3).max(5),
});

export type ShareCardContent = z.infer<typeof shareCardAiSchema>;
