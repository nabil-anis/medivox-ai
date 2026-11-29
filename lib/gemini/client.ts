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
        // v1beta: system instructions with JSON schema output and streaming need it (the SDK defaults to v1).
        httpOptions: { apiVersion: "v1beta", ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}) },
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
        "The Gemini model was not found. Set GEMINI_MODEL to a model your key can use (for example gemini-2.5-flash).",
      );
    }
    return new AppError("upstream", 502);
  }
  if (isTimeoutError(err)) return new AppError("timeout", 504);
  if (isNetworkError(err)) return new AppError("network", 502);
  return new AppError("upstream", 502);
}

/** Models tried in order when the chosen one is missing; the working one is remembered. */
const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
let workingModel: string | null = null;
let lastError = "";

function isModelMissing(err: unknown): boolean {
  const status = apiStatus(err);
  const msg = err instanceof Error ? err.message : "";
  return status === 404 || (status === 400 && /model|not (found|supported)/i.test(msg) && !/api[_ ]?key/i.test(msg));
}

/** Logs the real cause on the server (never the key) so it shows in Vercel's logs. */
function logGeminiError(where: string, model: string, err: unknown) {
  const status = apiStatus(err);
  const msg = (err instanceof Error ? err.message : String(err)).replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]").slice(0, 400);
  lastError = `${where} status=${status ?? "-"} ${msg}`;
  console.error(`[gemini] ${where} model=${model} status=${status ?? "-"} ${msg}`);
}

/** Run a call with the configured model, falling back to known models if it does not exist. */
async function withModel<T>(where: string, config: GeminiConfig, run: (model: string) => Promise<T>): Promise<T> {
  const candidates = [...new Set([workingModel ?? config.model, config.model, ...FALLBACK_MODELS])];
  let lastErr: unknown;
  for (const model of candidates) {
    try {
      const out = await run(model);
      workingModel = model;
      return out;
    } catch (err) {
      lastErr = err;
      if (!(err instanceof AppError)) logGeminiError(where, model, err);
      if (!isModelMissing(err)) throw err;
    }
  }
  throw lastErr;
}

export interface ProbeStep {
  step: string;
  ok: boolean;
  ms: number;
  status?: number | null;
  detail?: string;
}

const redact = (m: string) => m.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]").slice(0, 300);

/**
 * Diagnostic used by /api/health?probe=1. Checks that Google is reachable, lists
 * the Flash models the key can use, then tries each candidate model once.
 * Never returns the key; error messages are redacted.
 */
export async function probeGemini(): Promise<{ ok: boolean; model?: string; error?: string; baseUrl?: string; steps: ProbeStep[] }> {
  const steps: ProbeStep[] = [];
  lastError = "";
  let config: GeminiConfig;
  let ai: GoogleGenAI;
  try {
    ({ ai, config } = getClient());
  } catch (err) {
    return { ok: false, error: toAppError(err).code, steps };
  }
  const root = (config.baseUrl ?? "https://generativelanguage.googleapis.com").replace(/\/$/, "");
  let t = Date.now();
  try {
    const res = await fetch(`${root}/v1beta/models?pageSize=200`, { headers: { "x-goog-api-key": config.apiKey }, signal: AbortSignal.timeout(10_000) });
    const body = (await res.json().catch(() => ({}))) as { models?: { name?: string }[]; error?: { message?: string } };
    const names = (body.models ?? []).map((m) => (m.name ?? "").replace(/^models\//, "")).filter((n) => /flash/.test(n) && !/tts|image|audio|live|embed/.test(n));
    steps.push({ step: "list-models", ok: res.ok, ms: Date.now() - t, status: res.status, detail: res.ok ? names.slice(0, 25).join(", ") : redact(body.error?.message ?? "") });
  } catch (err) {
    steps.push({ step: "list-models", ok: false, ms: Date.now() - t, detail: redact(err instanceof Error ? `${err.name}: ${err.message}` : String(err)) });
  }
  for (const model of [...new Set([config.model, ...FALLBACK_MODELS])]) {
    t = Date.now();
    try {
      await ai.models.generateContent({ model, contents: [{ role: "user", parts: [{ text: "Reply with OK" }] }], config: { abortSignal: AbortSignal.timeout(12_000) } });
      steps.push({ step: `generate:${model}`, ok: true, ms: Date.now() - t });
      workingModel = model;
      // Exercise the same features the app uses: streaming with a system prompt, and JSON output.
      t = Date.now();
      try {
        const it = await streamChat("You are a test. Reply briefly.", [{ role: "user", parts: [{ text: "Say hi" }] }]);
        let text = "";
        for await (const c of it) text += c;
        steps.push({ step: "stream", ok: text.length > 0, ms: Date.now() - t });
      } catch (err) {
        steps.push({ step: "stream", ok: false, ms: Date.now() - t, detail: `${err instanceof AppError ? err.code : ""} ${redact(lastError)}` });
      }
      t = Date.now();
      try {
        await generateJson({ system: "Return JSON.", parts: [{ text: "Give ok=true" }], schema: z.object({ ok: z.boolean() }) });
        steps.push({ step: "json", ok: true, ms: Date.now() - t });
      } catch (err) {
        steps.push({ step: "json", ok: false, ms: Date.now() - t, detail: `${err instanceof AppError ? err.code : ""} ${redact(lastError)}` });
      }
      const allOk = steps.every((x) => x.ok || x.step === "list-models" || x.step.startsWith("generate:"));
      return { ok: allOk, model, baseUrl: config.baseUrl ? "custom" : undefined, steps };
    } catch (err) {
      steps.push({ step: `generate:${model}`, ok: false, ms: Date.now() - t, status: apiStatus(err), detail: redact(err instanceof Error ? `${err.name}: ${err.message}` : String(err)) });
    }
  }
  return { ok: false, error: "all_models_failed", baseUrl: config.baseUrl ? "custom" : undefined, steps };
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
    return await withModel("json", config, (model) => withRetry(
      async () => {
        const response = await ai.models.generateContent({
          model,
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
    ));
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
    const stream = await withModel("stream", config, (model) =>
      withRetry(
        () =>
          ai.models.generateContentStream({
            model,
            contents,
            config: { systemInstruction: system, temperature: 0.4, abortSignal: controller.signal },
          }),
        { retries: 1, shouldRetry: isTemporary },
      ),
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
  } catch (err) {
    logGeminiError("tts", model, err);
    return null;
  }
}
