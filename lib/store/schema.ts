import { z } from "zod";
import {
  checkResponseSchema,
  resolvedMedicineSchema,
  voiceAiResultSchema,
  voiceFeaturesSchema,
} from "../gemini/schemas";

/**
 * Everything MediVox keeps on the device. The same schema validates data
 * loaded from storage and files imported by the user.
 */

export const AGE_GROUPS = ["child", "teen", "adult", "older"] as const;
export const ageGroupSchema = z.enum(AGE_GROUPS);
export type AgeGroup = z.infer<typeof ageGroupSchema>;

const id = z.string().min(1).max(64);
const time = z.number().int().nonnegative();

export const spectrumSchema = z.object({
  freqs: z.array(z.number()).max(1200),
  db: z.array(z.number()).max(1200),
  harmonics: z.array(z.number()).max(40),
});

export const voiceSessionSchema = z.object({
  id,
  createdAt: time,
  features: voiceFeaturesSchema,
  quality: z.enum(["good", "fair", "poor"]),
  userNote: z.string().max(500).default(""),
  result: voiceAiResultSchema.nullable(),
  spectrum: spectrumSchema.nullable().optional(),
  /** Waiting for internet to get the AI explanation. */
  pending: z.boolean().optional(),
  /** Error code if a queued explanation failed (e.g. missing_key). */
  errorCode: z.string().max(40).optional(),
  language: z.enum(["en", "ur"]).default("en"),
  sample: z.boolean().optional(),
});
export type VoiceSession = z.infer<typeof voiceSessionSchema>;

export const medicineCheckSchema = z.object({
  id,
  createdAt: time,
  medicines: z.array(resolvedMedicineSchema).max(6),
  result: checkResponseSchema.nullable(),
  pending: z.boolean().optional(),
  errorCode: z.string().max(40).optional(),
  language: z.enum(["en", "ur"]).default("en"),
  sample: z.boolean().optional(),
});
export type MedicineCheck = z.infer<typeof medicineCheckSchema>;

export const storedMessageSchema = z.discriminatedUnion("kind", [
  z.object({
    id,
    kind: z.literal("text"),
    role: z.enum(["user", "assistant"]),
    content: z.string().max(20_000),
    error: z.boolean().optional(),
  }),
  z.object({ id, kind: z.literal("voice-result"), sessionId: id }),
  z.object({ id, kind: z.literal("medicine-result"), checkId: id }),
]);
export type StoredMessage = z.infer<typeof storedMessageSchema>;

export const conversationSchema = z.object({
  id,
  title: z.string().max(200),
  createdAt: time,
  updatedAt: time,
  messages: z.array(storedMessageSchema).max(400),
});
export type Conversation = z.infer<typeof conversationSchema>;

export const profileSchema = z.object({
  id,
  name: z.string().trim().min(1).max(40),
  ageGroup: ageGroupSchema,
  medicines: z.array(z.string().trim().min(1).max(60)).max(20),
  voiceSessions: z.array(voiceSessionSchema).max(500),
  checks: z.array(medicineCheckSchema).max(500),
  conversations: z.array(conversationSchema).max(100),
  createdAt: time,
  demo: z.boolean().optional(),
});
export type Profile = z.infer<typeof profileSchema>;

export const settingsSchema = z.object({
  trendAlerts: z.boolean().default(true),
  speechRate: z.number().min(0.5).max(1.5).default(1),
  tourDone: z.boolean().default(false),
  /** The user has read the voice-assistant privacy notice. */
  agentConsent: z.boolean().default(false),
});
export type Settings = z.infer<typeof settingsSchema>;

export const queueItemSchema = z.object({
  id,
  profileId: id,
  kind: z.enum(["check", "explain-voice"]),
  /** The check or voice session this request will fill in. */
  refId: id,
  createdAt: time,
});
export type QueueItem = z.infer<typeof queueItemSchema>;

export const appDataSchema = z.object({
  app: z.literal("medivox"),
  version: z.literal(1),
  profiles: z.array(profileSchema).min(1).max(12),
  activeProfileId: id,
  settings: settingsSchema,
  queue: z.array(queueItemSchema).max(100).default([]),
});
export type AppData = z.infer<typeof appDataSchema>;

/** A file exported by the user: one or more profiles. */
export const exportFileSchema = z.object({
  app: z.literal("medivox"),
  version: z.literal(1),
  exportedAt: time,
  profiles: z.array(profileSchema).min(1).max(12),
});
export type ExportFile = z.infer<typeof exportFileSchema>;
