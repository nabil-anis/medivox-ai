import { NextResponse } from "next/server";
import { runAgentTurn } from "@/lib/agent/orchestrator";
import { agentRequestSchema } from "@/lib/agent/schemas";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { getGeminiConfig } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** One turn of the voice agent "Noor". Audio is used only to understand the turn; it is not stored or logged. */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "agent");
    const body = await readJson(req, agentRequestSchema, LIMITS.maxAgentAudioBase64Chars + 40_000);
    if (!getGeminiConfig()) throw new AppError("missing_key", 503);
    const result = await runAgentTurn(body);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
