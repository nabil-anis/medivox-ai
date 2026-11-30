# MediVox AI

**A private, bilingual (English / اردو) health screening web app.**
Software Engineering course project. Team: Muhammad Nabeel (F23CSC009), Muhammad Imran (S24CSC013).

> **Educational tool. Not medical advice. Always consult a doctor or pharmacist.**
> MediVox does not diagnose any disease and never tells anyone to start, stop or change a medicine.

## What it does

| Module | What happens | Where it runs |
|---|---|---|
| **Medicine Interaction Checker** | Type or photograph 2–6 medicines → confirm generic ingredients → official US drug labels (openFDA) are fetched → Gemini compares every pair using **only that label text** → Mild / Moderate / Severe with a plain reason, food and supplement notes, and the source of every claim. | Server (Gemini + openFDA) |
| **Vocal Biomarker Screening** | A 10-second sustained "aaah" → pitch steadiness, jitter, shimmer, harmonics-to-noise ratio and spectrum computed **on the device** → only the numbers go to Gemini for a plain-language explanation. Audio is never uploaded. | Browser (Web Audio + Web Worker) |

| **Noor, voice assistant** | Speak or type about two or more medicines in Urdu, Roman Urdu, mixed Urdu-English, English, Arabic or another language → Gemini understands the request → the same openFDA-grounded check runs → Noor answers aloud in the language you ask for, remembers the conversation, asks follow-ups only when needed, compares alternatives and escalates emergencies (Rescue 1122). See [docs/AGENT.md](docs/AGENT.md). | Server (Gemini + openFDA) |

Plus: English/Urdu with full right-to-left layout · family profiles · pharmacist summary card (image, shared via WhatsApp/Web Share or downloaded) · read-aloud in English and Urdu · voice trend alerts · offline mode with queued requests · installable PWA · JSON export/import, PDF report, optional encryption, one-tap delete · demo mode and guided tour · interactive 3D "How It Works" · light and dark themes.

## Quick start

Requirements: Node.js 20.9+ (tested on 22), a Gemini API key from https://aistudio.google.com/apikey.

```bash
npm install
```
```bash
cp .env.example .env.local
```
Add `GEMINI_API_KEY`. `GEMINI_MODEL` is optional (default `gemini-2.5-flash`; `gemini-2.5-flash-lite` is cheaper). Open `/api/health?probe=1` to see which model answers. Noor uses Gemini Live (`GEMINI_LIVE_MODEL`, default `gemini-3.1-flash-live-preview`) for real-time voice; see docs/AGENT.md. Then:
```bash
npm run dev
```
Open http://localhost:3000 in Chrome or Edge. The microphone needs `localhost` or HTTPS.

Without a key the app still runs: voice measurements, history, profiles, trends, demo mode and the 3D explainer work; AI features show a clear "not set up yet" message when used.

Deploying to Vercel: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Checks

| Command | What it does |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (strict) |
| `npm test` | 100 Vitest unit tests: signal processing, synonyms, quote checks, schemas, safety rules (English, Urdu, Roman Urdu), store, encryption, trends, pronunciation, i18n completeness, CSP, Noor live prompt and tool |
| `npm run build` | Production build |
| `npm run check:bundle` | Confirms the Gemini key (and code reading it) is not in the browser bundle |
| `npm run test:e2e` | 45 Playwright tests against the production build, with Gemini and openFDA replaced by a local mock server (`tests/e2e/mock-server.mjs`) and a synthetic microphone |
| `npm run verify` | All of the above |

GitHub Actions runs the same steps on every push and pull request (`.github/workflows/ci.yml`).

## Project structure

```
app/                      pages (/, /medicines, /voice, /how-it-works, /profiles, /settings, /privacy, /report, /offline)
  api/                    check, identify, explain-voice, share-card, health, live-token, labels
components/               home, noor, medicines, voice, share, profiles, settings, three, tour, ui
lib/
  audio/                  recorder, YIN pitch, cycles, jitter, shimmer, HNR, FFT, quality, analysis worker
  gemini/                 client (timeout, one retry, zod-validated JSON), prompts, schemas
  openfda/                client, synonyms, offline brand list, quote verification
  store/                  local data: schema, pure operations, Web Crypto encryption
  i18n/                   English and Urdu dictionaries
  medicines.ts voice.ts identify.ts shareCard.ts safety.ts trends.ts pronunciation.ts speech.ts
proxy.ts                  per-request nonce Content Security Policy
public/sw.js              service worker (offline app shell)
tests/unit, tests/e2e
docs/                     SRS, design diagrams, threat model, test plan, user stories, deployment guide, specs
```

## How safety and privacy are enforced (in code, not only in prompts)

- **Medicines**: Gemini sees only openFDA label text. The server checks that every evidence quote appears word for word in the fetched label; otherwise the pair becomes "not enough data". Missing labels are never filled from AI memory. "Safe" (and the Urdu محفوظ) is never shown; "none found" always reads *"No interaction found in the labels checked. This does not mean there is none."* Every result advises a doctor or pharmacist. Severe results are firm but supportive.
- **Voice screening**: computed on the device; the API schema rejects any audio field. (The Noor assistant is different: with a consent note, its voice clips go to Gemini to understand speech, and are never stored or logged.) The server replaces any number Gemini writes with the measured value, uses the app's own quality rating, and removes sentences naming a disease (English and Urdu).
- **Chat**: emergency messages (chest pain, breathing trouble, overdose, in English or Urdu) get emergency advice and Rescue 1122 first.
- **Security**: key only in server environment variables; strict nonce-based CSP, HSTS and other headers; zod on every input and output; image type checked by magic bytes and size-limited; Upstash rate limiting (in-memory fallback); user and label text passed as data; no trackers. See [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md).
- **Data**: everything is stored only in the browser (localStorage), optionally encrypted with AES-GCM (PBKDF2 passphrase), exportable and deletable.

## Limitations (please read)

- **The voice features are not clinically validated.** They change with the microphone, room, distance and browser. Reference values (jitter ≈ 1.04 %, shimmer ≈ 3.81 %, MDVP as cited in Praat) are rough guides only. Our algorithms are simplified versions of Praat's and were validated on synthetic signals, not patients.
- **The app does not detect or diagnose any disease.** Trend alerts only compare a person with their own earlier readings.
- **openFDA labels are not a complete interaction database.** They are US labels, can be outdated, often describe interactions by drug class, and are shortened to fit the AI request. "No interaction found" does not mean harmless. Severity is an AI estimate.
- Ingredients come from Gemini (or an on-device guess offline) and must be confirmed by the user; many Pakistani brand names will not be recognised.
- Urdu text was written by the team with AI help and should be reviewed by a native speaker; Urdu read-aloud depends on an Urdu voice being installed on the device.
- PDF export uses the browser's print dialog ("Save as PDF"), which keeps Urdu text shaping correct.
- Noor's speech understanding was tested with a mock Gemini, not with many real speakers; spoken Urdu/Arabic replies need an installed device voice or `GEMINI_TTS_MODEL`. Noor compares alternatives by label interactions only; it has no price or stock data.
- Lighthouse scores depend on the device and network; see the test plan for the scores we measured.

## Credits
- Anatomy model: BodyParts3D © The Database Center for Life Science (CC BY 4.0), modified by open-anatomy-3d (CC BY 4.0); reduced for the web with `scripts/build-anatomy.mjs`. See `public/models/ATTRIBUTION.md`.
- Drug labels: openFDA. AI: Google Gemini.
