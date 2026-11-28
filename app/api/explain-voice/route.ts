import { NextResponse } from "next/server";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { voiceRequestSchema } from "@/lib/gemini/schemas";
import { explainVoice } from "@/lib/voice";

export const dynamic = "force-dynamic";

/** Explains on-device voice measurements. Accepts numbers only; audio is never accepted. */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "voice");
    const body = await readJson(req, voiceRequestSchema, 8_000);
    const result = await explainVoice(body);
    return NextResponse.json({ result }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
