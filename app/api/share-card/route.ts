import { NextResponse } from "next/server";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { shareCardRequestSchema } from "@/lib/gemini/schemas";
import { makeShareCard } from "@/lib/shareCard";

export const dynamic = "force-dynamic";

/** Writes the headline and questions for the pharmacist card; the image itself is drawn in the browser. */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "share");
    const body = await readJson(req, shareCardRequestSchema, 12_000);
    const card = await makeShareCard(body);
    return NextResponse.json({ card }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
