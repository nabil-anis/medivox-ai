import "server-only";

/** Server-only configuration. Never import this from a client component. */
export interface GeminiConfig {
  apiKey: string;
  model: string;
  /** Only used by tests to point the SDK at a local mock server. */
  baseUrl?: string;
}

/** Used when GEMINI_MODEL is not set; set GEMINI_MODEL to choose another model (e.g. gemini-3.5-flash-lite). */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const baseUrl = process.env.GEMINI_BASE_URL?.trim() || undefined;
  return { apiKey, model, baseUrl };
}

export function getOpenFdaBaseUrl(): string {
  return (process.env.OPENFDA_BASE_URL?.trim() || "https://api.fda.gov").replace(/\/$/, "");
}

export { LIMITS } from "./limits";
