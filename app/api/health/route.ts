import { NextResponse } from "next/server";
import { getGeminiConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

/** Tells the browser whether the AI is configured. Never returns the key. */
export function GET() {
  const config = getGeminiConfig();
  return NextResponse.json({ configured: config !== null }, { headers: { "Cache-Control": "no-store" } });
}
