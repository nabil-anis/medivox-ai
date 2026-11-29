// Mock Gemini REST API and openFDA for end-to-end tests. Never used in production.
// Gemini: POST /v1*/models/<model>:generateContent and :streamGenerateContent?alt=sse
// openFDA: GET /drug/label.json?search=openfda.generic_name:"<name>"
import http from "node:http";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.MOCK_PORT || 4010);
let rejectTuning = false;

const LABELS = {
  warfarin: {
    set_id: "mock-warfarin-set",
    effective_time: "20240115",
    openfda: { generic_name: ["WARFARIN SODIUM"], brand_name: ["Coumadin"] },
    boxed_warning: ["WARNING: BLEEDING RISK. Warfarin sodium can cause major or fatal bleeding."],
    drug_interactions: [
      "7 DRUG INTERACTIONS Concomitant use of drugs that increase bleeding risk, antibiotics, antifungals, botanical (herbal) products, and inhibitors and inducers of CYP2C9, 1A2, or 3A4 may affect INR. Acetaminophen, especially at doses above 2 g per day, may increase the INR and the risk of bleeding. Monitor INR more frequently.",
    ],
    contraindications: ["Pregnancy, except in women with mechanical heart valves. Hemorrhagic tendencies or blood dyscrasias."],
  },
  acetaminophen: {
    set_id: "mock-acetaminophen-set",
    effective_time: "20230601",
    openfda: { generic_name: ["ACETAMINOPHEN"], brand_name: ["Tylenol"] },
    warnings: [
      "Liver warning: This product contains acetaminophen. Severe liver damage may occur if you take more than 4,000 mg in 24 hours, with other drugs containing acetaminophen, or 3 or more alcoholic drinks every day while using this product.",
    ],
  },
  ibuprofen: {
    set_id: "mock-ibuprofen-set",
    effective_time: "20240301",
    openfda: { generic_name: ["IBUPROFEN"], brand_name: ["Advil"] },
    drug_interactions: ["Anticoagulants (e.g., warfarin): the combination of ibuprofen and warfarin has a greater risk of serious gastrointestinal bleeding than users of either drug alone."],
  },
  amoxicillin: {
    set_id: "mock-amoxicillin-set",
    effective_time: "20220301",
    openfda: { generic_name: ["AMOXICILLIN"], brand_name: ["Amoxil"] },
    drug_interactions: ["Probenecid decreases the renal tubular secretion of amoxicillin. Concurrent use may result in increased and prolonged blood levels of amoxicillin."],
    contraindications: ["Serious hypersensitivity reactions to amoxicillin or to other beta-lactams."],
  },
};

const RESOLVE = {
  panadol: ["paracetamol"],
  coumadin: ["warfarin"],
  amoxil: ["amoxicillin"],
  "panadol extra": ["paracetamol", "caffeine"],
  brufen: ["ibuprofen"],
  warfarin: ["warfarin"],
  ibuprofen: ["ibuprofen"],
  acetaminophen: ["acetaminophen"],
};

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function geminiText(text) {
  return { candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }] };
}

function allText(body) {
  return (body.contents || []).flatMap((c) => (c.parts || []).map((p) => p.text || "")).join("\n");
}

function systemText(body) {
  return (body.systemInstruction?.parts || []).map((p) => p.text || "").join("\n");
}

const MEDS = ["panadol", "brufen", "warfarin", "coumadin", "amoxil", "xyzzyplex"];

function agentUnderstand(text, hasAudio) {
  // The audio clip is "heard" as a fixed Roman Urdu question.
  const m = /Latest user message:\n<user_data>(.*)<\/user_data>/s.exec(text);
  const said = m ? JSON.parse(m[1]) : hasAudio ? "Panadol aur warfarin ek saath le sakta hoon?" : "";
  const low = said.toLowerCase();
  const found = MEDS.filter((x) => low.includes(x)).map((x) => x[0].toUpperCase() + x.slice(1));
  const emergency = /chest pain|seene mein dard|سینے میں درد|overdose/.test(low);
  const compare = /better|behtar/.test(low);
  return {
    transcript: said,
    inputLanguage: /[a-z]/.test(low) && !/aur|mein|hai|hoon|batao/.test(low) ? "en" : "ur",
    requestedReplyLanguage: /arabic|عربی/.test(low) ? "ar" : /in english/.test(low) ? "en" : "",
    intent: emergency ? "emergency" : compare ? "compare_options" : found.length === 1 && said.trim().split(/\s+/).length <= 2 ? "provide_info" : found.length ? "check_interaction" : /meri dawaiyan|my medicines/.test(low) ? "check_interaction" : "greeting_or_smalltalk",
    medicines: found.map((name) => ({ name, role: compare ? (name === "Warfarin" ? "current" : "option") : "unspecified" })),
    symptoms: /bukhar|fever/.test(low) ? ["fever"] : [],
    facts: /warfarin leta/.test(low) ? ["takes warfarin"] : [],
    usesProfileMedicines: /meri dawaiyan|my medicines/.test(low),
    emergency,
  };
}

function agentReply(sys, text) {
  const tools = /<tool_results>(.*)<\/tool_results>/s.exec(text)?.[1] ?? "{}";
  const needs = /The app still needs: (.*?)\. Ask/.exec(text)?.[1];
  const arabic = sys.includes("reply in Arabic");
  const urdu = sys.includes("reply in Urdu");
  const t = JSON.parse(tools);
  const summary = t.interactionCheck ? t.interactionCheck.map((p) => `${p.pair.join("+")}:${p.status}:${p.severityAiEstimate}`).join(",") : t.comparison ? `best:${t.comparison.best}` : "none";
  return {
    reply: (arabic ? "MOCK_AR مرحباً، هذه نتيجة الملصقات. " : urdu ? "MOCK_UR میں نے لیبل دیکھے۔ " : "MOCK_NOOR I checked the labels. ") + `Result: [${summary}]. These are safe together.`,
    followUpQuestion: needs ? (urdu ? "دوسری دوا کا نام کیا ہے؟" : "What is the second medicine?") : "",
    nextSteps: ["Keep a note of any unusual bleeding."],
    escalateToProfessional: false,
  };
}

function handleGenerate(body) {
  const sys = systemText(body);
  const text = allText(body);
  if (sys.includes('understanding layer of "Noor"')) {
    const hasAudio = (body.contents || []).some((c) => (c.parts || []).some((p) => p.inlineData));
    return agentUnderstand(text, hasAudio);
  }
  if (sys.includes("You are Noor")) return agentReply(sys, text);
  if (sys.includes("You explain voice measurements")) {
    return {
      summary: "Your voice measurements look steady. MOCK_VOICE_SUMMARY",
      observations: [
        { feature: "Pitch (F0) mean", value: "999 Hz", meaning: "This is the average speed your vocal folds vibrated." },
        { feature: "Jitter (local)", value: "0 %", meaning: "Timing wobble was small compared with the rough guide." },
        { feature: "Shimmer (local)", value: "0 %", meaning: "Loudness wobble was small compared with the rough guide." },
      ],
      recordingQuality: "poor",
      suggestedNextSteps: ["Repeat the recording in the same quiet room to compare."],
      disclaimer: "This is an educational tool, not medical advice or a diagnosis.",
    };
  }
  if (sys.includes("You read photos of medicine packets")) {
    return {
      medicines: [
        { nameOnPack: "Panadol", status: "resolved", ingredients: ["paracetamol"] },
        { nameOnPack: "Coumadin", status: "resolved", ingredients: ["warfarin"] },
      ],
    };
  }
  if (sys.includes("You find food, drink")) {
    const ing = /Ingredient: "([^"]+)"/.exec(text)?.[1];
    if (ing === "acetaminophen") {
      return {
        notes: [
          { topic: "alcohol", note: "The label warns about liver damage with 3 or more alcoholic drinks every day.", evidenceQuote: "3 or more alcoholic drinks every day while using this product" },
          { topic: "food", note: "Made-up note that must be dropped.", evidenceQuote: "Take with plenty of grapefruit juice every morning" },
        ],
      };
    }
    return { notes: [] };
  }
  if (sys.includes("You write a short summary card")) {
    const ur = sys.includes("Urdu");
    return ur
      ? { headline: "لیبلز میں ایک ممکنہ تعامل کا ذکر ہے۔", questions: ["کیا مجھے INR زیادہ بار چیک کروانا چاہیے؟", "acetaminophen کی کتنی مقدار میرے لیے موزوں ہے؟", "کن علامات پر مجھے فوراً رابطہ کرنا چاہیے؟"] }
      : { headline: "The labels mention one possible interaction. MOCK_SHARE", questions: ["Should my INR be checked more often?", "How much acetaminophen is right for me?", "Which warning signs mean I should call you straight away?", "Stop taking warfarin now."] };
  }
  if (sys.includes("You map medicine names")) {
    const m = /<user_data>(.*)<\/user_data>/s.exec(text);
    const names = m ? JSON.parse(m[1]) : [];
    return {
      medicines: names.map((n) => {
        const hit = RESOLVE[n.toLowerCase()];
        return hit ? { input: n, status: "resolved", ingredients: hit } : { input: n, status: "unknown", ingredients: [], note: "Not recognised" };
      }),
    };
  }
  if (sys.includes("You check whether two medicine ingredients interact")) {
    const a = /Ingredient A: "([^"]+)"/.exec(text)?.[1];
    const b = /Ingredient B: "([^"]+)"/.exec(text)?.[1];
    const pair = [a, b].sort().join("+");
    const urdu = sys.includes("Urdu");
    if (pair === "acetaminophen+warfarin") {
      return {
        status: "interaction_found",
        severity: "moderate",
        explanation: "The warfarin label says acetaminophen may increase the INR and the risk of bleeding.",
        evidenceQuote: "Acetaminophen, especially at doses above 2 g per day, may increase the INR and the risk of bleeding.",
        quoteFromIngredient: "warfarin",
        advice: "Ask your pharmacist how much acetaminophen is right for you.",
        ...(urdu ? { explanation: "warfarin کا لیبل کہتا ہے کہ acetaminophen خون بہنے کا خطرہ بڑھا سکتی ہے۔ MOCK_UR", advice: "اپنے فارماسسٹ سے پوچھیں۔" } : {}),
      };
    }
    if (pair === "ibuprofen+warfarin") {
      return {
        status: "interaction_found",
        severity: "severe",
        explanation: "The ibuprofen label warns of a greater risk of serious stomach bleeding with warfarin.",
        evidenceQuote: "the combination of ibuprofen and warfarin has a greater risk of serious gastrointestinal bleeding",
        quoteFromIngredient: "ibuprofen",
        advice: "Speak to your pharmacist before using these together.",
      };
    }
        if (pair === "amoxicillin+warfarin") {
      // A quote that is NOT in the label: the server must downgrade this.
      return {
        status: "interaction_found",
        severity: "severe",
        explanation: "Made-up interaction.",
        evidenceQuote: "Amoxicillin always doubles the effect of warfarin in every patient.",
        quoteFromIngredient: "warfarin",
        advice: "Talk to a doctor.",
      };
    }
    return {
      status: "none_found_in_labels",
      severity: "mild",
      explanation: "These are safe together.",
      evidenceQuote: "",
      quoteFromIngredient: "",
      advice: "It is safe.",
    };
  }
  return { error: "unknown prompt" };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    try {
      if (req.method === "GET" && url.pathname === "/health") return json(res, 200, { ok: true });

      // Gemini Live ephemeral tokens.
      if (req.method === "POST" && url.pathname.endsWith("/auth_tokens")) {
        const tuned = raw.includes("thinkingConfig") || raw.includes("realtimeInputConfig");
        return json(res, 200, { name: tuned ? "auth_tokens/mock-tuned-token" : "auth_tokens/mock-live-token" });
      }
      // Test switch: make sessions with latency tuning fail at setup (to test the fallback).
      if (req.method === "POST" && url.pathname === "/mock/reject-tuning") {
        rejectTuning = url.searchParams.get("on") === "1";
        return json(res, 200, { rejectTuning });
      }

      if (req.method === "GET" && url.pathname === "/drug/label.json") {
        const search = url.searchParams.get("search") || "";
        const name = /:"([^"]+)"/.exec(search)?.[1]?.toLowerCase();
        const label = name && LABELS[name];
        if (!label) return json(res, 404, { error: { code: "NOT_FOUND", message: "No matches found!" } });
        return json(res, 200, { meta: { results: { total: 1 } }, results: [label] });
      }

      if (req.method === "POST" && url.pathname.includes(":streamGenerateContent")) {
        const body = JSON.parse(raw || "{}");
        // Only the latest user turn decides the mock behaviour.
        const lastUser = [...(body.contents || [])].reverse().find((c) => c.role === "user");
        // Consecutive user turns are merged into one turn, so use its last part.
        const text = lastUser?.parts?.at(-1)?.text || "";
        if (text.includes("FAIL_UPSTREAM")) return json(res, 500, { error: { code: 500, message: "internal", status: "INTERNAL" } });
        if (text.includes("FAIL_RATE")) return json(res, 429, { error: { code: 429, message: "quota", status: "RESOURCE_EXHAUSTED" } });
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        const chunks = ["**Jitter** is a small wobble ", "in the timing of each voice cycle. ", "MOCK_CHAT_REPLY"];
        let i = 0;
        const send = () => {
          if (i < chunks.length) {
            res.write(`data: ${JSON.stringify(geminiText(chunks[i++]))}\n\n`);
            setTimeout(send, 60);
          } else res.end();
        };
        return send();
      }

      if (req.method === "POST" && url.pathname.includes(":generateContent") && url.pathname.includes("mock-tts")) {
        // Text-to-speech: 0.2 s of a quiet 24 kHz tone as 16-bit PCM.
        const n = 4800;
        const pcm = Buffer.alloc(n * 2);
        for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * i) / 24000) * 3000), i * 2);
        return json(res, 200, { candidates: [{ content: { role: "model", parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm.toString("base64") } }] }, finishReason: "STOP" }] });
      }

      if (req.method === "POST" && url.pathname.includes(":generateContent")) {
        const body = JSON.parse(raw || "{}");
        return json(res, 200, geminiText(JSON.stringify(handleGenerate(body))));
      }

      json(res, 404, { error: "not found" });
    } catch (err) {
      json(res, 500, { error: String(err) });
    }
  });
});

// ---- Gemini Live (BidiGenerateContentConstrained) ----
// Plays one scripted conversation: hears the user (audio or text), calls the
// label tool, then speaks a reply with captions. Interrupt-free and quick.
function pcmTone(ms) {
  const n = Math.round((24000 * ms) / 1000);
  const pcm = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 330 * i) / 24000) * 2500), i * 2);
  return pcm.toString("base64");
}
const wss = new WebSocketServer({ noServer: true });
// The SDK joins the base URL and path with a double slash, so match loosely.
server.on("upgrade", (req, socket, head) => {
  if (!req.url.includes("GenerativeService.BidiGenerateContentConstrained")) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});
wss.on("connection", (ws, req) => {
  const token = new URL(req.url, "http://x").searchParams.get("access_token");
  if (token !== "auth_tokens/mock-live-token" && token !== "auth_tokens/mock-tuned-token") return ws.close(1008, "bad token");
  const tuned = token === "auth_tokens/mock-tuned-token";
  let audioChunks = 0;
  let asked = false;
  const send = (m) => ws.readyState === 1 && ws.send(Buffer.from(JSON.stringify(m)));
  const ask = (heard) => {
    if (asked) return;
    asked = true;
    if (heard) send({ serverContent: { inputTranscription: { text: heard } } });
    send({ toolCall: { functionCalls: [{ id: "call-1", name: "check_medicine_labels", args: { medicines: ["acetaminophen", "warfarin"], spoken_names: ["Panadol", "warfarin"] } }] } });
  };
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.setup) {
      if (tuned && rejectTuning) return ws.close(1007, "Invalid setup field");
      return send({ setupComplete: {} });
    }
    if (m.realtimeInput?.text) {
      const t = m.realtimeInput.text;
      if (/chest pain/i.test(t)) {
        send({ serverContent: { outputTranscription: { text: "Please call Rescue 1122 now." }, modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: pcmTone(150) } }] } } });
        return send({ serverContent: { turnComplete: true } });
      }
      asked = false;
      return ask(null);
    }
    if (m.realtimeInput?.audio && ++audioChunks === 8) return ask("Can I take Panadol with warfarin?");
    if (m.toolResponse) {
      const out = m.toolResponse.functionResponses?.[0]?.response?.output;
      const quoted = out?.mentions?.length ? "Be careful: acetaminophen can raise your INR on warfarin." : "These are commonly taken together.";
      send({ serverContent: { outputTranscription: { text: `MOCK_NOOR_REPLY ${quoted} Please confirm with your pharmacist.` }, modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: pcmTone(400) } }] } } });
      send({ serverContent: { turnComplete: true } });
    }
  });
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock server on ${PORT}`));
