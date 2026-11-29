import { EndSensitivity, GoogleGenAI, Modality, StartSensitivity, ThinkingLevel } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { getGeminiConfig } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { DEFAULT_LIVE_MODEL, LIVE_TOOL, liveSystemPrompt } from "@/lib/live/shared";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    language: z.enum(["en", "ur"]).default("en"),
    ageGroup: z.enum(["child", "teen", "adult", "senior"]).optional(),
    medicines: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    /** Fallback without the latency tuning, used only if a session with it fails to start. */
    basic: z.boolean().optional(),
  })
  .strict();

/**
 * Issues a single-use, short-lived token for a Gemini Live session. The model,
 * system prompt and tool are locked into the token, so the browser can stream
 * audio straight to Gemini (no extra hop, near-zero latency) without ever
 * seeing the real API key.
 */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "live");
    const body = await readJson(req, schema, 4_000);
    const config = getGeminiConfig();
    if (!config) throw new AppError("missing_key", 503);
    const model = process.env.GEMINI_LIVE_MODEL?.trim() || DEFAULT_LIVE_MODEL;
    const ai = new GoogleGenAI({ apiKey: config.apiKey, httpOptions: { apiVersion: "v1alpha", ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}) } });
    const now = Date.now();
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(now + 30 * 60_000).toISOString(),
        newSessionExpireTime: new Date(now + 60_000).toISOString(),
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: liveSystemPrompt({ uiLanguage: body.language, ageGroup: body.ageGroup, medicines: body.medicines }),
            tools: [{ functionDeclarations: [LIVE_TOOL as never] }],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.GEMINI_LIVE_VOICE?.trim() || "Kore" } } },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            ...(body.basic
              ? {}
              : {
                  // Latency: notice the end of speech quickly and answer without long deliberation.
                  realtimeInputConfig: {
                    automaticActivityDetection: {
                      startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
                      endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
                      silenceDurationMs: 450,
                      prefixPaddingMs: 120,
                    },
                  },
                  thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                }),
          },
        },
        lockAdditionalFields: [],
        httpOptions: { apiVersion: "v1alpha", ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}) },
      },
    });
    if (!token.name) throw new AppError("upstream", 502);
    // GEMINI_BASE_URL is only set in automated tests (mock server).
    return NextResponse.json({ token: token.name, model, ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (!(err instanceof AppError)) console.error("[live-token]", err instanceof Error ? err.message.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]").slice(0, 300) : err);
    return errorResponse(err);
  }
}
