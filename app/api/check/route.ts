import { NextResponse } from "next/server";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { getGeminiConfig } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { checkRequestSchema } from "@/lib/gemini/schemas";
import { checkMedicines } from "@/lib/medicines";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Interaction check grounded only in openFDA label text. */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "check");
    const body = await readJson(req, checkRequestSchema, 8_000);
    if (!getGeminiConfig()) throw new AppError("missing_key", 503);
    const result = await checkMedicines(body);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
