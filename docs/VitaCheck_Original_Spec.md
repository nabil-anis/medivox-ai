# VitaCheck: AI Health Assistant

Software Engineering course project
Group members: Muhammad Nabeel (F23CSC009), Muhammad Imran (S24CSC013)

## 1. What to build

One web app with a chat-style interface and three areas:

1. **Voice Check**: the user records their voice, the app measures acoustic features, and Gemini explains them in plain language.
2. **Medicine Interaction Checker**: the user enters two or more medicines, the app looks up official drug label text, and Gemini explains possible interactions.
3. **How It Works**: an interactive 3D model showing both processes step by step.

This is an **educational screening demo, not a medical device**. It must never diagnose a disease, name a likely disease from a voice sample, or tell a user to start, stop or change a medicine.

## 2. Tech stack

- Next.js (App Router) with TypeScript in strict mode
- Tailwind CSS
- three, @react-three/fiber, @react-three/drei for 3D
- `@google/genai` (official Gemini SDK), called only from server routes
- zod for validating requests and AI responses
- Web Audio API for recording and analysis
- Vitest for unit tests, Playwright for end-to-end tests
- No database and no login. History is stored in `localStorage`.

Use current stable versions. Check the official docs for SDK syntax before writing Gemini code.

## 3. Environment

`.env.local` (never commit it; provide `.env.example`):

```
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
```

- Read the model name from `GEMINI_MODEL`; never hard-code it. `gemini-3.5-flash-lite` is the cheaper alternative.
- The API key must never reach the browser. No `NEXT_PUBLIC_` prefix.
- If the key is missing, show a clear setup message instead of crashing.

## 4. Design: warm, Claude-style chat interface

Take inspiration from Claude's calm, minimal chat layout. Do **not** use Claude or Anthropic names, logos or icons. The app has its own name and mark.

### Colors (define as CSS variables)

| Token | Light | Dark |
|---|---|---|
| Background | `#FAF9F5` | `#262624` |
| Sidebar | `#F0EEE6` | `#1F1E1D` |
| Card / input | `#FFFFFF` | `#30302E` |
| Accent (terracotta) | `#D97757` | `#D97757` |
| Accent hover | `#C6613F` | `#E08A6D` |
| Text | `#1F1E1D` | `#FAF9F5` |
| Muted text | `#6B6963` | `#A6A39A` |
| Border | `#E3E0D6` | `#3F3E3A` |

On terracotta buttons use dark text (`#1F1E1D`) so it stays readable.

### Typography and shape

- Headings and assistant replies: a serif font (Source Serif 4)
- Buttons, inputs and labels: Inter
- Rounded corners (12 to 16 px), thin borders, very soft shadows, generous spacing

### Layout

- Left sidebar: new chat, Voice Check, Medicine Checker, How It Works, history, theme toggle. It collapses to a drawer on mobile.
- Center column (max width about 760 px): greeting, then the conversation.
- Bottom: large rounded input with a send button, a microphone button (opens Voice Check) and a pill button (opens Medicine Checker).
- Empty state: a short greeting and three suggestion cards, one per area.
- Replies stream in, support Markdown, and show a thinking indicator.
- Results appear as cards inside the conversation.
- A small permanent footer: "Educational tool, not medical advice."

## 5. Feature: Voice Check

### User flow

1. Show consent text: what is recorded, what is sent to Google, and that nothing is saved on a server.
2. Ask the user to say a steady "aaah" for 5 seconds in a quiet room.
3. Show a live waveform and countdown.
4. Check quality: reject recordings that are silent, too short, clipped or noisy, and say how to fix it.
5. Compute features in the browser.
6. Send the numbers (and the audio only if the user ticks a box) to `/api/voice`.
7. Show a result card.

### Features to compute in code (not by Gemini)

Capture mono PCM and run the analysis in a Web Worker. Disable echo cancellation, noise suppression and auto gain in `getUserMedia`, because they distort the measurements.

| Feature | Method |
|---|---|
| Pitch (F0) mean and variation | Autocorrelation or YIN on short frames |
| Jitter (local, %) | Mean absolute difference between consecutive periods, divided by mean period |
| Shimmer (local, %) | Mean absolute difference between consecutive peak amplitudes, divided by mean amplitude |
| HNR (dB) | `10 * log10(r / (1 - r))`, where r is the normalized autocorrelation peak |
| Spectrum | FFT, plotted with the harmonics marked |
| Duration, loudness | From the samples |

Show reference values (jitter about 1.04%, shimmer about 3.81%, from the MDVP system as cited in Praat) with the note that microphones and rooms change results, so these are rough guides only.

### Gemini response (structured JSON, validated with zod)

```
{
  "summary": string,
  "observations": [{ "feature": string, "value": string, "meaning": string }],
  "recordingQuality": "good" | "fair" | "poor",
  "suggestedNextSteps": string[],
  "disclaimer": string
}
```

System prompt rules: explain only the numbers supplied; never invent measurements; never diagnose or list suspected diseases; use calm, simple language; suggest seeing a doctor if the user reports symptoms or voice changes that persist.

## 6. Feature: Medicine Interaction Checker

### User flow

1. The user adds 2 to 6 medicines as chips (brand or generic name).
2. `/api/medicines/resolve` asks Gemini for the generic ingredient(s) of each name. The user must **confirm or edit** them before continuing. Unknown names are marked unknown, never guessed.
3. For each ingredient, the server fetches the label from openFDA:
   `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"warfarin"&limit=5`
4. Collect `drug_interactions`, `contraindications`, `warnings` and `boxed_warning` text where present.
5. Gemini checks every pair using **only that label text**.
6. Show one card per pair.

Notes:
- Do not use the old RxNav drug interaction API. It was discontinued in January 2024.
- openFDA uses US names. Map common differences (paracetamol to acetaminophen, salbutamol to albuterol).
- Brand names sold in Pakistan may not resolve, which is why the confirmation step is required.
- Split combination medicines into separate ingredients.

### Pair result (structured JSON)

```
{
  "pair": [string, string],
  "status": "interaction_found" | "none_found_in_labels" | "insufficient_data",
  "severity": "high" | "moderate" | "low" | "unknown",
  "explanation": string,
  "evidenceQuote": string,
  "source": string,
  "advice": string
}
```

Safety rules:
- The server checks that `evidenceQuote` really appears in the fetched label text. If not, downgrade to `insufficient_data`.
- Never display "safe". Say "No interaction found in the labels checked. This does not mean there is none."
- Label severity as an AI estimate.
- If openFDA fails or has no label, show `insufficient_data`. Never fill the gap from Gemini's memory.
- Always advise confirming with a doctor or pharmacist.

## 7. General chat

`/api/chat` streams answers about the app, voice features and medicine basics. Same safety rules. For emergencies (chest pain, trouble breathing, overdose), tell the user to contact emergency services or go to a hospital immediately, before anything else.

## 8. 3D "How It Works"

A page at `/how-it-works` with a react-three-fiber scene. Build all shapes in code so no external model files are needed. Two tabs:

**Voice pipeline**
1. Stylized head and vocal folds that vibrate
2. Sound waves travelling to a microphone
3. Waveform turning into frequency bars
4. Jitter (timing wobble) and shimmer (loudness wobble) highlighted
5. Features flowing into an AI node
6. Result card appearing

**Medicine pipeline**
1. Two pill objects with name labels
2. Names resolving to ingredients
3. Label documents fetched from a database cylinder
4. AI node comparing them
5. A colored link between the pills showing the result

Controls: play, pause, previous, next, step dots, orbit, zoom, reset view. Each step has a two-line caption in simple English. Clicking an object explains it. Add a slider that increases jitter and shimmer so viewers can see and hear the difference.

Also show a small 3D status animation while each real analysis runs, matching the current stage.

Load 3D lazily, keep it smooth on an ordinary laptop, respect "reduce motion", and show a 2D step list if WebGL is unavailable.

## 9. Structure

```
app/
  page.tsx                  chat home
  voice/page.tsx
  medicines/page.tsx
  how-it-works/page.tsx
  api/chat, api/voice, api/medicines/resolve, api/medicines/check
components/   chat/, voice/, medicines/, three/, ui/
lib/
  audio/      recorder, pitch, jitter, shimmer, hnr, quality, wav
  gemini/     client, prompts, schemas
  openfda/    client, synonyms
tests/
```

## 10. Reliability rules

- Validate every input and output with zod.
- Time out external calls; retry once on temporary errors.
- Show friendly messages for: no microphone, permission denied, no internet, bad API key, rate limit, invalid AI response.
- Limit message length, audio size and request rate.
- Convert audio to 16-bit WAV before sending it.
- Treat user text and label text as data, never as instructions to the model.
- Do not log audio, medicine lists or chats.
- Keyboard accessible, screen reader labels, responsive from 360 px wide.

## 11. Tests and definition of done

Unit tests:
- Generated 200 Hz tone: pitch within 1 Hz, jitter and shimmer near zero
- Tone with known added jitter and shimmer: measured values close to the added ones
- Silence and clipped audio are rejected
- Synonym mapping, quote verification, schema validation

End-to-end tests with mocked Gemini and openFDA:
- Full Voice Check flow
- Full Medicine Checker flow
- Missing API key and failed request messages
- 3D page loads and steps work

Done means: `npm run build`, lint and all tests pass; both flows also work with a real API key; works in Chrome and Edge on desktop and on a phone; no console errors; the key is absent from the client bundle.

## 12. Build order

1. Project setup, theme, chat layout
2. Gemini server client and streaming chat
3. Audio recording and analysis, with unit tests
4. Voice Check screens and API
5. Medicine Checker with openFDA
6. 3D How It Works
7. Error handling, tests, README

After each step, run the app and tests and fix problems before moving on. Report anything that could not be verified; do not claim it works.

## 13. Documents for the course

Create in `docs/`:
- `SRS.md`: functional and non-functional requirements
- `DESIGN.md`: use case, sequence, activity and component diagrams (Mermaid)
- `TEST-PLAN.md`: test cases with expected results
- `README.md` (project root): setup, run steps, limitations

State these limitations honestly: the voice features are not clinically validated, the app does not detect disease, and openFDA labels are not a complete interaction database.
