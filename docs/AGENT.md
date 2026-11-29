# Noor: the real-time voice agent

Noor is built like the Ta'eed assistant: a direct Gemini Live voice call. The microphone streams to Gemini and her voice streams back, with no tools or extra steps in between, so she answers as soon as you stop talking and you can interrupt her.

## How it works
1. **Token** (`/api/live-token`): the server creates a single-use Gemini Live token (30 min, new session within 60 s) with the model, Noor's instructions and voice locked in. The real API key never reaches the browser (Ta'eed embeds its key in the page; MediVox does not).
2. **Live session** (`lib/live/session.ts`): an AudioWorklet (`public/live-worklet.js`) streams 16 kHz PCM; 24 kHz audio chunks are played back to back; `interrupted` stops playback at once (barge-in); input and output transcriptions become captions.
3. **Instructions** (`lib/live/shared.ts`): Urdu first with a Pakistani accent (English medical terms allowed; Hindi-script or Roman transcripts are treated as Urdu); switches language only when asked. Verdict first, one-sentence reason, two or three sentences; full pharmacology knowledge including foods, herbs and home remedies; no narration, sources or disclaimers; doctor only when truly important; never "safe" as a guarantee; never tell someone to stop a prescribed medicine; Rescue 1122 for emergencies; never diagnose.
4. **Latency tuning**: high end-of-speech sensitivity (450 ms) and minimal thinking; if Google rejects these, the call reconnects once without them.
5. **Safety on the device**: every transcript is checked with `detectEmergency` (English, Urdu, Roman Urdu); a match shows tap-to-call Rescue 1122 and Edhi 115.

The written medicine checker (`/medicines`) still grounds results in openFDA labels, and uses Gemini's pharmacist knowledge for items with no label.

## Privacy
Voice streams to Google only during the call; nothing is recorded or stored. Profile names are never sent.

## Configuration
`GEMINI_API_KEY` (required), `GEMINI_LIVE_MODEL` (default `gemini-3.1-flash-live-preview`), `GEMINI_LIVE_VOICE` (default `Kore`).
