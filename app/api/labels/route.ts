import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { findLabelMentions } from "@/lib/live/labels";

export const dynamic = "force-dynamic";

const schema = z.object({ medicines: z.array(z.string().trim().min(2).max(60)).min(1).max(6) }).strict();

/** Fast, AI-free label lookup used by Noor's live voice session (openFDA only). */
export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "labels");
    const { medicines } = await readJson(req, schema, 4_000);
    return NextResponse.json(await findLabelMentions(medicines), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
