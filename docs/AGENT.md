# Noor: the MediVox voice agent

Noor (نور) is a voice-first assistant for medicine questions. Users speak or type in Urdu, Roman Urdu, mixed Urdu-English, English, Arabic or another language, name two or more medicines, and Noor checks the **official openFDA labels** (the same grounded, quote-verified pipeline as the Medicine Checker) and explains the result **in the language they ask for**.

Page: `/assistant` · API: `POST /api/agent` · Code: `lib/agent/*`, `components/agent/AgentPage.tsx`.

## Architecture (one turn)

```mermaid
flowchart TB
  subgraph Input["Input layer"]
    MIC[Mic: tap to talk, automatic end-of-speech] --> WAV[16 kHz WAV clip]
    TXT[Typed text]
  end
  subgraph Intel["Intelligence layer"]
    U["Gemini: understand<br/>transcript · intent · medicines · symptoms · facts · requested language<br/>(Roman Urdu, code-switching, Pakistani colloquialisms)"]
    MEM[(Conversation state<br/>medicines · facts · asked questions · last check<br/>this tab only)]
    P[Profile: age group + usual medicines<br/>only if the user allows]
  end
  subgraph Action["Action layer: decision logic + tools (code)"]
    PLAN[planTurn]
    T1[identify_medicines]
    T2[check_interactions<br/>openFDA + verified quotes]
    T3[compare_alternatives]
    T4[use_profile_medicines]
    T5[escalate]
  end
  subgraph Safety["Safety layer (code)"]
    S1[emergency first: EN, Urdu, Roman Urdu]
    S2[no 'safe' · no diagnosis · pharmacist step · severe → professional]
  end
  subgraph Output["Output layer"]
    R["Gemini: reply as Noor<br/>in the requested language, grounded only in tool results"]
    TTS[Gemini TTS (optional) or browser voice]
    UI[Reply · follow-up · next steps · result card · comparison · emergency card]
  end
  WAV --> U
  TXT --> U
  MEM --> U
  U --> PLAN
  P --> PLAN
  MEM --> PLAN
  PLAN --> T1 & T2 & T3 & T4 & T5
  T1 & T2 & T3 & T4 & T5 --> R
  R --> S2 --> TTS --> UI
  PLAN --> S1 --> UI
```

The safety-critical routing (which tools run, emergencies, what counts as a result) is **deterministic code**, not the model's free choice; Gemini handles understanding and wording.

## Blueprint coverage

| Capability | How Noor does it | Where |
|---|---|---|
| Natural voice conversations | Tap the mic, speak normally; end of speech is detected automatically (loudness-based VAD, ~1.2 s of quiet). Replies are spoken (Gemini TTS when `GEMINI_TTS_MODEL` is set, else the device voice). Hands-free mode listens again after each reply. | `lib/agent/capture.ts`, `AgentPage.tsx` |
| Multilingual | Understands any language Gemini understands; replies in 16 listed languages (Urdu, English, Arabic, Punjabi, Sindhi, Pashto, Persian, Hindi, Bengali, Turkish, Malay, Indonesian, French, Spanish, German, Chinese). Ask in speech ("Arabic mein batao") or pick in settings. RTL for Urdu/Arabic/Persian/Pashto/Sindhi/Punjabi. | `languages.ts`, `chooseReplyLanguage` |
| Urdu vocabulary recognition | Prompted for formal and colloquial Urdu, Roman Urdu, code-switching, regional words, accent tolerance, context ("sugar" = diabetes, "BP ki goli"). Transcripts keep the user's own script. Emergency rules also cover Roman Urdu. | `prompts.ts`, `safety.ts` |
| Intent detection | 9 intents (check, compare, ask about one medicine, symptoms, emergency, app help, providing info, small talk, other). | `understandingSchema` |
| Data extraction | Medicines (with role: current / new / option), symptoms, facts, "my medicines". | `understandingSchema` |
| Contextual memory | Medicines and facts persist across turns; "and with Brufen?" is checked against the earlier medicine. Stored only in this tab (sessionStorage), cleared by "New conversation". | `mergeMedicines`, `planTurn` |
| Personalised responses | Optional: the active profile's age group and usual medicines (never the name). "Meri dawaiyan" uses them. | `profile` in request |
| Intelligent questioning | A follow-up is asked only when something is missing (second medicine, generic name of an unknown brand) and never repeated (`askedQuestions`). | `planTurn` → `needs` |
| Domain-specific knowledge | Interaction facts come only from openFDA label text, with quotes verified word for word; the model is told not to use memory. | `checkMedicines` |
| Decision support / actionable output | 1–4 practical next steps; severe interactions or red-flag symptoms escalate to a pharmacist/doctor. | `agentReplySchema` |
| Safety guardrails | Emergencies (English, Urdu, Roman Urdu, or model flag) skip tools and show "Call Rescue 1122 / Edhi 115" first; no diagnosis, no "safe", no dosing advice; pharmacist step always added after a check. | `finalizeAgentReply`, `planTurn` |
| Tool calling | identify_medicines, check_interactions (openFDA), compare_alternatives, use_profile_medicines, escalate. Shown under "What Noor did". | `orchestrator.ts` |
| Cost/option comparison | Compares alternatives by **label interactions with what the user already takes**. Options with missing label data are never recommended. **Price and availability are not available** to this app (no price database); Noor says so and points to the pharmacist. | `rankComparison` |
| Human-like personality | Consistent persona (warm, calm, brief, spoken style), empathetic tone. | `replySystemPrompt` |
| Conversation state management | State object round-trips each turn: medicines, facts, reply language, asked questions, last check, turn count. | `agentStateSchema` |
| Privacy-aware processing | Voice clip is sent to Gemini only to understand the turn; not stored or logged. No names sent. Memory stays in the tab. Profile use can be switched off. A consent note is shown before first use. | `AgentPage.tsx`, `route.ts` |

## Honest limits

- Speech understanding and Urdu/Arabic quality depend on the Gemini model; we tested the pipeline with a mock, not with real speech from many speakers and accents.
- Browser voices for Urdu/Arabic are missing on many desktops; set `GEMINI_TTS_MODEL` for spoken replies in those languages (language support depends on the TTS model).
- Safety post-filters cover English and Urdu text; for other reply languages they rely on the prompt rules plus the grounded result card that is always shown.
- No price or stock data.
