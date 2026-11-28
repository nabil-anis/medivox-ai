import "server-only";
import { GoogleGenAI, type Content, type Part } from "@google/genai";
import { z } from "zod";
import { getGeminiConfig, type GeminiConfig } from "../config";
import { AppError } from "../errors";
import { isNetworkError, isTemporaryStatus, isTimeoutError, withRetry } from "../http";

const JSON_TIMEOUT_MS = 30_000;
const STREAM_TIMEOUT_MS = 60_000;

let cached: { key: string; ai: GoogleGenAI } | null = null;

function getClient(): { ai: GoogleGenAI; config: GeminiConfig } {
  const config = getGeminiConfig();
  if (!config) throw new AppError("missing_key", 503);
  const cacheKey = `${config.apiKey}|${config.baseUrl ?? ""}`;
  if (!cached || cached.key !== cacheKey) {
    cached = {
      key: cacheKey,
      ai: new GoogleGenAI({
        apiKey: config.apiKey,
        ...(config.baseUrl ? { httpOptions: { baseUrl: config.baseUrl } } : {}),
      }),
    };
  }
  return { ai: cached.ai, config };
}

/**
 * The SDK throws ApiError with an HTTP status. Checked by shape rather than
 * instanceof, because bundling can load more than one copy of the class.
 */
function apiStatus(err: unknown): number | null {
  if (err && typeof err === "object" && (err as { name?: unknown }).name === "ApiError") {
    const status = (err as { status?: unknown }).status;
    return typeof status === "number" ? status : null;
  }
  return null;
}

/** Map SDK / network errors to app errors with friendly messages. */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const status = apiStatus(err);
  if (status !== null) {
    const e = { status, message: err instanceof Error ? err.message : "" };
    const msg = e.message;
    if (e.status === 400 && /api[_ ]?key/i.test(msg)) return new AppError("bad_key", 502);
    if (e.status === 401 || e.status === 403) return new AppError("bad_key", 502);
    if (e.status === 429) return new AppError("rate_limited", 429);
    if (e.status === 408 || e.status === 504) return new AppError("timeout", 504);
    if (e.status === 404) {
      return new AppError(
        "upstream",
        502,
        "The Gemini model named in GEMINI_MODEL was not found. Check the model name in .env.local.",
      );
    }
    return new AppError("upstream", 502);
  }
  if (isTimeoutError(err)) return new AppError("timeout", 504);
  if (isNetworkError(err)) return new AppError("network", 502);
  return new AppError("upstream", 502);
}

function isTemporary(err: unknown): boolean {
  if (err instanceof AppError) return err.code === "invalid_ai_response";
  const status = apiStatus(err);
  if (status !== null) return isTemporaryStatus(status);
  return isTimeoutError(err) || isNetworkError(err);
}

export interface JsonCallOptions<T extends z.ZodType> {
  system: string;
  /** Text and optional inline data. User and label text must be passed inside here as data. */
  parts: Part[];
  schema: T;
  /** JSON schema sent to Gemini; defaults to one generated from the zod schema. */
  jsonSchema?: unknown;
  temperature?: number;
  /** Extra check after zod parsing; throw to treat the answer as invalid (and retry once). */
  validate?: (value: z.infer<T>) => void;
}

/** Ask Gemini for structured JSON, validate with zod, retry once on temporary or invalid output. */
export async function generateJson<T extends z.ZodType>(opts: JsonCallOptions<T>): Promise<z.infer<T>> {
  const { ai, config } = getClient();
  const jsonSchema = opts.jsonSchema ?? toGeminiJsonSchema(opts.schema);
  try {
    return await withRetry(
      async () => {
        const response = await ai.models.generateContent({
          model: config.model,
          contents: [{ role: "user", parts: opts.parts }],
          config: {
            systemInstruction: opts.system,
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            temperature: opts.temperature ?? 0.2,
            abortSignal: AbortSignal.timeout(JSON_TIMEOUT_MS),
          },
        });
        const text = response.text;
        if (!text) throw new AppError("invalid_ai_response", 502);
        let raw: unknown;
        try {
          raw = JSON.parse(stripCodeFence(text));
        } catch {
          throw new AppError("invalid_ai_response", 502);
        }
        const parsed = opts.schema.safeParse(raw);
        if (!parsed.success) throw new AppError("invalid_ai_response", 502);
        if (opts.validate) {
          try {
            opts.validate(parsed.data);
          } catch {
            throw new AppError("invalid_ai_response", 502);
          }
        }
        return parsed.data;
      },
      { retries: 1, shouldRetry: isTemporary },
    );
  } catch (err) {
    throw toAppError(err);
  }
}

/** Gemini accepts a subset of JSON Schema; drop the keywords it does not need. */
export function toGeminiJsonSchema(schema: z.ZodType): unknown {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12", io: "output" }) as Record<string, unknown>;
  const clean = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(clean);
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node)) {
        if (k === "$schema" || k === "pattern" || k === "additionalProperties") continue;
        out[k] = clean(v);
      }
      return out;
    }
    return node;
  };
  return clean(json);
}

function stripCodeFence(text: string): string {
  const t = text.trim();
  const m = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(t);
  return m?.[1] ?? t;
}

/**
 * Stream a chat answer. The first chunk is awaited before returning, so key,
 * rate-limit and network errors become normal JSON errors instead of a broken stream.
 */
export async function streamChat(system: string, contents: Content[]): Promise<AsyncGenerator<string>> {
  const { ai, config } = getClient();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STREAM_TIMEOUT_MS);

  let iterator: AsyncIterator<{ text?: string }>;
  let first: IteratorResult<{ text?: string }>;
  try {
    const stream = await withRetry(
      () =>
        ai.models.generateContentStream({
          model: config.model,
          contents,
          config: { systemInstruction: system, temperature: 0.4, abortSignal: controller.signal },
        }),
      { retries: 1, shouldRetry: isTemporary },
    );
    iterator = stream[Symbol.asyncIterator]();
    first = await iterator.next();
  } catch (err) {
    clearTimeout(timer);
    throw toAppError(err);
  }

  async function* rest(): AsyncGenerator<string> {
    try {
      if (!first.done && first.value.text) yield first.value.text;
      if (first.done) return;
      while (true) {
        const next = await iterator.next();
        if (next.done) break;
        if (next.value.text) yield next.value.text;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  return rest();
}

/**
 * Optional Gemini text-to-speech (set GEMINI_TTS_MODEL). Returns 16-bit PCM
 * (24 kHz mono) as base64, or null if not configured or if it fails; the
 * browser's own speech synthesis is used as a fallback.
 */
export async function synthesizeSpeech(text: string, languageCode: string): Promise<{ pcmBase64: string; sampleRate: number } | null> {
  const model = process.env.GEMINI_TTS_MODEL?.trim();
  if (!model) return null;
  try {
    const { ai } = getClient();
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          languageCode,
          voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.GEMINI_TTS_VOICE?.trim() || "Kore" } },
        },
        abortSignal: AbortSignal.timeout(20_000),
      },
    });
    const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    const data = part?.inlineData?.data;
    if (!data) return null;
    const rate = Number(/rate=(\d+)/.exec(part?.inlineData?.mimeType ?? "")?.[1]) || 24000;
    return { pcmBase64: data, sampleRate: rate };
  } catch {
    return null;
  }
}
