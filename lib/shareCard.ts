import "server-only";
import { generateJson } from "./gemini/client";
import { buildShareCardPrompt, shareCardSystemPrompt } from "./gemini/prompts";
import { shareCardAiSchema, type ShareCardContent, type ShareCardRequest } from "./gemini/schemas";
import { containsSafeClaim } from "./safety";

/** Questions only: drop anything that reads like an instruction to change medicines, or says "safe". */
const INSTRUCTION = /\b(stop|start|skip|double|increase|decrease|switch)\b[^?]*\b(taking|dose|medicine|tablet)/i;
const INSTRUCTION_UR = /(بند کر دیں|شروع کر دیں|چھوڑ دیں|خوراک بڑھا|خوراک کم)/;

export function finalizeShareCard(ai: ShareCardContent): ShareCardContent {
  const questions = ai.questions
    .map((q) => q.trim())
    .filter((q) => /[?؟]$/.test(q) && !containsSafeClaim(q) && !(INSTRUCTION.test(q) && !/\?$/.test(q)) && !INSTRUCTION_UR.test(q));
  return {
    headline: containsSafeClaim(ai.headline) ? "" : ai.headline.trim(),
    questions: questions.slice(0, 5),
  };
}

export async function makeShareCard(req: ShareCardRequest): Promise<ShareCardContent> {
  const ai = await generateJson({
    system: shareCardSystemPrompt(req.language ?? "en"),
    parts: [{ text: buildShareCardPrompt(req.medicines, req.pairs) }],
    schema: shareCardAiSchema,
    temperature: 0.2,
  });
  return finalizeShareCard(ai);
}
