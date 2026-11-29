import { NextResponse, type NextRequest } from "next/server";
import { getGeminiConfig } from "@/lib/config";
import { probeGemini } from "@/lib/gemini/client";
import { allowRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tells the browser whether the AI is configured. Never returns the key.
 * `?probe=1` also makes one tiny live call and reports which model answered, or an error code.
 */
export async function GET(req: NextRequest) {
  const config = getGeminiConfig();
  const headers = { "Cache-Control": "no-store" };
  if (req.nextUrl.searchParams.get("probe") !== "1" || !config) {
    return NextResponse.json({ configured: config !== null }, { headers });
  }
  if (!(await allowRequest(req, "health"))) return NextResponse.json({ configured: true, ok: false, error: "rate_limited" }, { status: 429, headers });
  const probe = await probeGemini();
  return NextResponse.json({ configured: true, ...probe }, { headers });
}
