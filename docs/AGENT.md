# Noor: the real-time voice agent

Noor answers questions about medicine combinations by voice, in the user's language, with near-zero latency.

## How it works

```
Browser mic ──16 kHz PCM──▶ Gemini Live (WebSocket) ──24 kHz audio + captions──▶ speakers
                                   │
                                   └─ tool call: check_medicine_labels(generic names)
                                          ▼
                                   /api/labels (openFDA only, cached, no AI)
```

1. **Token** (`/api/live-token`): the server creates a single-use Gemini Live token that expires in 30 minutes (a new session must start within 60 s). The model, system prompt, tool and voice are **locked into the token**, so the browser can stream audio straight to Google without the real API key and cannot change Noor's rules.
2. **Live session** (`lib/live/session.ts`): an AudioWorklet (`public/live-worklet.js`) streams the microphone as 16 kHz PCM. Noor's audio arrives in 24 kHz chunks that are scheduled back to back. When the user speaks over her, Gemini sends `interrupted` and playback stops at once (barge-in). Input and output transcriptions become live captions.
3. **Grounding without delay**: while the user is still talking, the browser spots medicine names in the live transcript (English, Roman Urdu and common Urdu spellings) and starts the openFDA lookup (`/api/labels`) at once. When Noor silently calls `check_medicine_labels`, the answer is usually already there, so the tool call adds almost no time. Interaction warnings come from these label sentences; if the labels link nothing, Noor gives well-established pharmacist guidance without inventing interactions. The quotes are available on screen under "Sources".
4. **Persona**: Noor talks like a pharmacist at the counter: direct, short, no "let me check", no mention of sources, no boilerplate disclaimers. In Urdu she speaks everyday Pakistani Urdu.
5. **Latency tuning**: high end-of-speech sensitivity (450 ms of silence ends a turn) and minimal model thinking. If Google ever rejects these settings, the session reconnects once without them.
6. **Safety**: the locked prompt forbids "safe", diagnosis and medication changes, and requires pointing to a pharmacist or doctor. The user's words (spoken or typed) are also checked on the device with `detectEmergency` (English, Urdu, Roman Urdu); a match shows a red panel with tap-to-call Rescue 1122 and Edhi 115.

## Privacy
- Voice streams to Google only while the call is on; nothing is recorded or stored by MediVox. This is a consented exception to "audio is never uploaded", which applies to voice screening.
- Profile names are never sent. Saved medicines are included only if the user allows it in Settings.

## Configuration
- `GEMINI_API_KEY` (required, server only).
- `GEMINI_LIVE_MODEL` (optional, default `gemini-3.1-flash-live-preview`).
- `GEMINI_LIVE_VOICE` (optional, default `Kore`).

## Tests
`tests/e2e/noor.spec.ts` holds a full conversation against a mock Gemini Live server (`tests/e2e/mock-server.mjs`) with a fake microphone: captions, tool call, label quotes, spoken reply, emergency panel.
