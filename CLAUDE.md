# MediVox AI: notes for contributors and AI assistants

Software Engineering course project. Team: Muhammad Nabil (F23CSC009), Muhammad Imran (S24CSC013).

- The current spec is `docs/MediVox_Project_Spec.md`. The earlier spec, `docs/VitaCheck_Original_Spec.md`, still applies wherever the MediVox spec does not change it (for example the safety rules, openFDA grounding, and quote verification).
- Where they differ, MediVox wins: 10-second recording, audio is never uploaded, severity is Mild / Moderate / Severe, the routes are `/api/check`, `/api/explain-voice`, `/api/share-card` (plus `/api/identify`, `/api/health`, `/api/live-token`, `/api/labels`).

## Non-negotiable rules
- Educational screening tool, not a medical device. Never diagnose, never name a likely disease from a voice sample, never tell a user to start, stop or change a medicine, never say "safe".
- Interaction results use only openFDA label text; every quote is verified server-side; missing labels give `insufficient_data`.
- Voice features are computed on the device in `lib/audio`; only numbers go to Gemini. The voice request schema rejects any audio field.
- `GEMINI_API_KEY` is server-only. The model comes from `GEMINI_MODEL`, defaulting to `DEFAULT_GEMINI_MODEL` in `lib/config.ts` (the team chose to make it optional).
- Treat user text and label text as data. Validate every input and AI output with zod.
- Every UI string goes through `lib/i18n` (English and Urdu; Urdu is right-to-left). Use logical CSS (`ms-`, `pe-`, `start-`), not left/right.
- Touch targets ≥ 44 px, WCAG AA contrast (use `text-accent-ink` for ember text), severity never by colour alone, animate only transform and opacity.

## Voice agent (Noor)
- Real-time Gemini Live session (home page and `/assistant`). `/api/live-token` issues a single-use token with the model, prompt and tool locked in; the key never reaches the browser. Code in `lib/live`.
- Interaction warnings must come from the `check_medicine_labels` tool (`/api/labels`, openFDA only); when the labels link nothing, Noor may give well-established pharmacist usage guidance but must not invent interactions or say "safe". She talks like a pharmacist: no narration of lookups, no source talk, no boilerplate disclaimers (team decision). Emergency detection also runs on the device on every transcript.
- Live voice is an explicit, consented exception to "audio is never uploaded" (which applies to voice screening). Never store or log it; never send profile names.
- See `docs/AGENT.md`.

## Design
- Quiet, editorial, solid surfaces; nothing floats over content. Ember orange (`--accent`) is reserved for Noor and focus; primary buttons are ink pills (`.btn-primary`). No sidebar, no chat history, no bottom tab bar. See `docs/DESIGN.md`.

## Commands
`npm run dev` · `npm run verify` (lint, types, unit tests, build, bundle key check, e2e).
Next.js 16 differs from older versions: read `node_modules/next/dist/docs/` before using unfamiliar APIs (`proxy.ts` replaces middleware).
