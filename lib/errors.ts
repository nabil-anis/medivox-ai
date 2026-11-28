/**
 * Error codes shared by the server routes and the browser.
 * Each one maps to a friendly, plain-language message.
 */
export const ERROR_CODES = [
  "missing_key",
  "bad_key",
  "rate_limited",
  "too_many_requests",
  "timeout",
  "network",
  "upstream",
  "invalid_ai_response",
  "bad_request",
  "payload_too_large",
  "no_microphone",
  "permission_denied",
  "offline",
  "unknown",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const FRIENDLY_MESSAGES: Record<ErrorCode, string> = {
  missing_key:
    "The AI service is not set up yet. Add GEMINI_API_KEY and GEMINI_MODEL to .env.local (see .env.example), then restart the app.",
  bad_key:
    "The Gemini API key was rejected. Check that GEMINI_API_KEY in .env.local is correct and active, then restart the app.",
  rate_limited:
    "The AI service is busy or the usage limit was reached. Please wait a minute and try again.",
  too_many_requests: "You are sending requests too quickly. Please wait a moment and try again.",
  timeout: "The request took too long. Please check your connection and try again.",
  network: "Could not reach the server. Please check your internet connection and try again.",
  upstream: "An outside service had a problem. Please try again in a moment.",
  invalid_ai_response:
    "The AI returned an answer we could not check, so it was not shown. Please try again.",
  bad_request: "Some of the information sent was not valid. Please check it and try again.",
  payload_too_large: "That is too much data to send at once. Please shorten it and try again.",
  no_microphone: "No microphone was found. Connect a microphone and try again.",
  permission_denied:
    "Microphone access was blocked. Allow microphone access in your browser's site settings, then try again.",
  offline: "You are offline. This needs internet.",
  unknown: "Something went wrong. Please try again.",
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  constructor(code: ErrorCode, status: number, message?: string) {
    super(message ?? FRIENDLY_MESSAGES[code]);
    this.code = code;
    this.status = status;
    this.name = "AppError";
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string };
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && (ERROR_CODES as readonly string[]).includes(value);
}

/** Turn any failed fetch response or thrown value into a friendly message (browser side). */
export async function readErrorResponse(res: Response): Promise<{ code: ErrorCode; message: string }> {
  try {
    const body = (await res.json()) as Partial<ErrorBody>;
    if (body.error && isErrorCode(body.error.code)) {
      return { code: body.error.code, message: body.error.message || FRIENDLY_MESSAGES[body.error.code] };
    }
  } catch {
    // fall through
  }
  if (res.status === 429) return { code: "too_many_requests", message: FRIENDLY_MESSAGES.too_many_requests };
  if (res.status === 413) return { code: "payload_too_large", message: FRIENDLY_MESSAGES.payload_too_large };
  return { code: "unknown", message: FRIENDLY_MESSAGES.unknown };
}

export function networkErrorMessage(err: unknown): { code: ErrorCode; message: string } {
  if (err instanceof DOMException && err.name === "AbortError") {
    return { code: "timeout", message: FRIENDLY_MESSAGES.timeout };
  }
  return { code: "network", message: FRIENDLY_MESSAGES.network };
}
