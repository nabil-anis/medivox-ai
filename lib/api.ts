import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { AppError, FRIENDLY_MESSAGES, type ErrorBody } from "./errors";
import { allowRequest, type RateRoute } from "./rateLimit";

export function errorResponse(err: unknown): NextResponse<ErrorBody> {
  const e = err instanceof AppError ? err : new AppError("unknown", 500);
  // Log only the error code: never audio, medicine lists or chat text.
  if (e.status >= 500) console.error(`[api] ${e.code}`);
  return NextResponse.json({ error: { code: e.code, message: e.message || FRIENDLY_MESSAGES[e.code] } }, { status: e.status });
}

/** Read and validate a JSON body with a hard size limit. */
export async function readJson<T extends z.ZodType>(req: Request, schema: T, maxBytes: number): Promise<z.infer<T>> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw new AppError("payload_too_large", 413);
  const text = await req.text();
  if (text.length > maxBytes) throw new AppError("payload_too_large", 413);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new AppError("bad_request", 400);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new AppError("bad_request", 400, first?.message && first.message.length < 160 ? `${FRIENDLY_MESSAGES.bad_request} (${first.message})` : undefined);
  }
  return parsed.data;
}

export async function enforceRateLimit(req: Request, route: RateRoute) {
  if (!(await allowRequest(req, route))) throw new AppError("too_many_requests", 429);
}
