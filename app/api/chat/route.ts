import type { Content } from "@google/genai";
import { enforceRateLimit, errorResponse, readJson } from "@/lib/api";
import { streamChat } from "@/lib/gemini/client";
import { chatSystemPrompt } from "@/lib/gemini/prompts";
import { chatRequestSchema } from "@/lib/gemini/schemas";
import { detectEmergency, emergencyMessage } from "@/lib/safety";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await enforceRateLimit(req, "chat");
    const { messages, language } = await readJson(req, chatRequestSchema, 64_000);
    const last = messages[messages.length - 1]!;
    const emergency = detectEmergency(last.content);

    // Gemini expects turns to alternate and start with the user: drop leading
    // assistant turns and merge consecutive turns from the same side.
    const contents: Content[] = [];
    for (const m of messages) {
      const role = m.role === "user" ? "user" : "model";
      const text = m.role === "user" ? `<user_data>${m.content}</user_data>` : m.content;
      if (!contents.length && role === "model") continue;
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) prev.parts!.push({ text });
      else contents.push({ role, parts: [{ text }] });
    }

    const encoder = new TextEncoder();
    let gen: AsyncGenerator<string> | null = null;
    try {
      gen = await streamChat(chatSystemPrompt(language), contents);
    } catch (err) {
      // For an emergency, still deliver the safety message even if the AI is unavailable.
      if (!emergency) throw err;
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        if (emergency) controller.enqueue(encoder.encode(emergencyMessage(language)));
        if (gen) {
          try {
            for await (const chunk of gen) controller.enqueue(encoder.encode(chunk));
          } catch {
            controller.enqueue(encoder.encode(language === "ur" ? "\n\n_کنکشن کے مسئلے کی وجہ سے جواب ادھورا رہ گیا۔ براہِ کرم دوبارہ کوشش کریں۔_" : "\n\n_The answer was cut off because of a connection problem. Please try again._"));
          }
        }
        controller.close();
      },
      async cancel() {
        await gen?.return(undefined);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
