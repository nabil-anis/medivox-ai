import { z } from "zod";
import { checkResponseSchema, languageSchema } from "../gemini/schemas";
import { LIMITS } from "../limits";
import { LANGUAGE_CODES } from "./languages";

/* ------------------------------------------------------------------ */
/* Conversation state (kept by the browser, sent back each turn)      */
/* ------------------------------------------------------------------ */

const shortText = (max: number) => z.string().trim().max(max);
const medName = z.string().trim().min(1).max(LIMITS.medicineNameChars).regex(/^[\p{L}\p{N}][\p{L}\p{N} .,'()/+%-]*$/u);

export const agentMedicineSchema = z.object({
  name: medName,
  ingredients: z.array(z.string().trim().min(2).max(80)).max(LIMITS.maxIngredientsPerMedicine),
  status: z.enum(["resolved", "unknown"]),
});
export type AgentMedicine = z.infer<typeof agentMedicineSchema>;

export const agentStateSchema = z.object({
  /** Medicines mentioned so far in this conversation (contextual memory). */
  medicines: z.array(agentMedicineSchema).max(8).default([]),
  /** Short facts the user shared that matter for later answers (e.g. "takes warfarin daily"). */
  facts: z.array(shortText(120)).max(8).default([]),
  /** Language the user asked replies to be in. */
  replyLanguage: z.enum(LANGUAGE_CODES).optional(),
  /** Questions already asked, so they are not repeated. */
  askedQuestions: z.array(shortText(200)).max(6).default([]),
  /** Summary of the last interaction check. */
  lastCheck: z
    .array(z.object({ pair: z.tuple([z.string(), z.string()]), status: z.string().max(40), severity: z.string().max(20) }))
    .max(21)
    .optional(),
  turn: z.number().int().min(0).max(500).default(0),
});
export type AgentState = z.infer<typeof agentStateSchema>;

export const emptyAgentState = (): AgentState => ({ medicines: [], facts: [], askedQuestions: [], turn: 0 });

/* ------------------------------------------------------------------ */
/* Request                                                            */
/* ------------------------------------------------------------------ */

export const agentRequestSchema = z
  .object({
    /** Typed text, or a short voice clip (16-bit mono WAV, at most 30 s). */
    text: z.string().trim().min(1).max(LIMITS.chatMessageChars).optional(),
    audio: z
      .object({
        mimeType: z.literal("audio/wav"),
        data: z.string().min(100).max(LIMITS.maxAgentAudioBase64Chars).regex(/^[A-Za-z0-9+/]+={0,2}$/),
      })
      .optional(),
    history: z
      .array(z.object({ role: z.enum(["user", "agent"]), text: z.string().max(2000) }))
      .max(12)
      .default([]),
    state: agentStateSchema.default(emptyAgentState()),
    /** Only what personalisation needs: no names. Sent only when the user allows it. */
    profile: z
      .object({
        ageGroup: z.enum(["child", "teen", "adult", "older"]),
        medicines: z.array(medName).max(20),
      })
      .strict()
      .nullable()
      .default(null),
    uiLanguage: languageSchema,
    replyLanguage: z.union([z.literal("auto"), z.enum(LANGUAGE_CODES)]).default("auto"),
    speak: z.boolean().default(false),
  })
  .strict()
  .refine((v) => !!v.text !== !!v.audio, { message: "Send either text or audio." });

export type AgentRequest = z.infer<typeof agentRequestSchema>;

/* ------------------------------------------------------------------ */
/* What Gemini returns                                                */
/* ------------------------------------------------------------------ */

export const INTENTS = [
  "check_interaction",
  "compare_options",
  "ask_about_medicine",
  "symptom_or_health_concern",
  "emergency",
  "app_help",
  "provide_info",
  "greeting_or_smalltalk",
  "other",
] as const;
export type Intent = (typeof INTENTS)[number];

/** Input layer: transcript, intent and extracted data. */
export const understandingSchema = z.object({
  transcript: z.string().max(2000),
  inputLanguage: z.string().max(20),
  requestedReplyLanguage: z.string().max(20),
  intent: z.enum(INTENTS),
  medicines: z
    .array(z.object({ name: z.string().min(1).max(80), role: z.enum(["current", "new", "option", "unspecified"]) }))
    .max(8),
  symptoms: z.array(z.string().max(120)).max(8),
  facts: z.array(z.string().max(120)).max(5),
  usesProfileMedicines: z.boolean(),
  emergency: z.boolean(),
});
export type Understanding = z.infer<typeof understandingSchema>;

/** Output layer: the spoken reply. */
export const agentReplySchema = z.object({
  reply: z.string().min(1).max(1500),
  followUpQuestion: z.string().max(300),
  nextSteps: z.array(z.string().min(1).max(300)).max(4),
  escalateToProfessional: z.boolean(),
});
export type AgentReply = z.infer<typeof agentReplySchema>;

/* ------------------------------------------------------------------ */
/* Response to the browser                                            */
/* ------------------------------------------------------------------ */

export const toolCallSchema = z.object({
  name: z.enum(["identify_medicines", "check_interactions", "compare_alternatives", "use_profile_medicines", "escalate"]),
  summary: z.string(),
});
export type ToolCall = z.infer<typeof toolCallSchema>;

export const comparisonSchema = z.object({
  current: z.array(z.string()),
  options: z.array(z.object({ option: z.string(), highest: z.string(), interactions: z.number() })),
  best: z.string().nullable(),
});
export type Comparison = z.infer<typeof comparisonSchema>;

export const agentResponseSchema = z.object({
  transcript: z.string(),
  intent: z.enum(INTENTS),
  replyLanguage: z.string(),
  reply: z.string(),
  followUpQuestion: z.string(),
  nextSteps: z.array(z.string()),
  escalation: z
    .object({ level: z.enum(["emergency", "professional"]), message: z.string() })
    .nullable(),
  toolCalls: z.array(toolCallSchema),
  check: z.object({ medicines: z.array(agentMedicineSchema), result: checkResponseSchema }).nullable(),
  comparison: comparisonSchema.nullable(),
  state: agentStateSchema,
  audio: z.object({ mimeType: z.literal("audio/wav"), data: z.string() }).nullable(),
});
export type AgentResponse = z.infer<typeof agentResponseSchema>;
