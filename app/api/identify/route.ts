import { NextResponse } from "next/server";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { identifyRequestSchema } from "@/lib/gemini/schemas";
import { identifyMedicines } from "@/lib/identify";
import { LIMITS } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Typed names or one photo -> generic ingredients. The photo is not stored or logged. */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "identify");
    const body = await readJson(req, identifyRequestSchema, LIMITS.maxImageBase64Chars + 2_000);
    const medicines = await identifyMedicines(body);
    return NextResponse.json({ medicines }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
