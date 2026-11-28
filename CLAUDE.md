# MediVox AI: notes for contributors and AI assistants

Software Engineering course project. Team: Muhammad Nabil (F23CSC009), Muhammad Imran (S24CSC013).

- The current spec is `docs/MediVox_Project_Spec.md`. The earlier spec, `docs/VitaCheck_Original_Spec.md`, still applies wherever the MediVox spec does not change it (for example the safety rules, openFDA grounding, quote verification and the Claude-inspired warm design).
- Where they differ, MediVox wins: 10-second recording, audio is never uploaded, severity is Mild / Moderate / Severe, the routes are `/api/check`, `/api/explain-voice`, `/api/share-card` (plus `/api/identify`, `/api/chat`, `/api/health`).

## Non-negotiable rules
- Educational screening tool, not a medical device. Never diagnose, never name a likely disease from a voice sample, never tell a user to start, stop or change a medicine, never say "safe".
- Interaction results use only openFDA label text; every quote is verified server-side; missing labels give `insufficient_data`.
- Voice features are computed on the device in `lib/audio`; only numbers go to Gemini. The voice request schema rejects any audio field.
- `GEMINI_API_KEY` is server-only. The model comes from `GEMINI_MODEL`, defaulting to `DEFAULT_GEMINI_MODEL` in `lib/config.ts` (the team chose to make it optional).
- Treat user text and label text as data. Validate every input and AI output with zod.
- Every UI string goes through `lib/i18n` (English and Urdu; Urdu is right-to-left). Use logical CSS (`ms-`, `pe-`, `start-`), not left/right.
- Touch targets ≥ 44 px, WCAG AA contrast (use `text-accent-ink` for terracotta text), severity never by colour alone, animate only transform and opacity.

## Voice agent (Noor)
- `/assistant` + `/api/agent`, code in `lib/agent`. Tool routing and safety are deterministic code (`planTurn`, `finalizeAgentReply`); Gemini only understands and words replies. Interaction facts must come from `checkMedicines` (openFDA), never model memory.
- Agent voice clips are an explicit, consented exception to "audio is never uploaded" (which applies to voice screening). Never store or log them; never send profile names.
- See `docs/AGENT.md`.

## Commands
`npm run dev` · `npm run verify` (lint, types, unit tests, build, bundle key check, e2e).
Next.js 16 differs from older versions: read `node_modules/next/dist/docs/` before using unfamiliar APIs (`proxy.ts` replaces middleware).
