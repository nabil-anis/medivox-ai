import "server-only";

/** Server-only configuration. Never import this from a client component. */
export interface GeminiConfig {
  apiKey: string;
  model: string;
  /** Only used by tests to point the SDK at a local mock server. */
  baseUrl?: string;
}

export function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) return null;
  const baseUrl = process.env.GEMINI_BASE_URL?.trim() || undefined;
  return { apiKey, model, baseUrl };
}

export function getOpenFdaBaseUrl(): string {
  return (process.env.OPENFDA_BASE_URL?.trim() || "https://api.fda.gov").replace(/\/$/, "");
}

export { LIMITS } from "./limits";
