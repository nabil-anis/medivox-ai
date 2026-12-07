# MediVox AI: notes for contributors and AI assistants

Software Engineering course project. Team: Muhammad Nabeel (F23CSC009), Muhammad Imran (S24CSC013).

- The current spec is `docs/MediVox_Project_Spec.md`. The earlier spec, `docs/VitaCheck_Original_Spec.md`, still applies wherever the MediVox spec does not change it (for example the safety rules, openFDA grounding, and quote verification).
- Where they differ, MediVox wins: 10-second recording, audio is never uploaded, severity is Mild / Moderate / Severe, the routes are `/api/check`, `/api/explain-voice`, `/api/share-card` (plus `/api/identify`, `/api/health`, `/api/live-token`).

## Non-negotiable rules
- Educational screening tool, not a medical device. Never diagnose, never name a likely disease from a voice sample, never tell a user to start, stop or change a medicine, never say "safe".
- Interaction results in the checker use openFDA label text; every quote is verified server-side. When an item has no FDA label (foods, herbs, local products), Gemini's pharmacist knowledge is used and marked `basis: "ai"`; if Gemini is unsure, the pair is `insufficient_data`.
- Voice features are computed on the device in `lib/audio`; only numbers go to Gemini. The voice request schema rejects any audio field.
- `GEMINI_API_KEY` is server-only. The model comes from `GEMINI_MODEL`, defaulting to `DEFAULT_GEMINI_MODEL` in `lib/config.ts` (the team chose to make it optional).
- Treat user text and label text as data. Validate every input and AI output with zod.
- Every UI string goes through `lib/i18n` (English and Urdu; Urdu is right-to-left). Use logical CSS (`ms-`, `pe-`, `start-`), not left/right.
- Touch targets ≥ 44 px, WCAG AA contrast (use `text-accent-ink` for ember text), severity never by colour alone, animate only transform and opacity.

## Voice agent (Noor)
- Real-time Gemini Live session (home page and `/assistant`). `/api/live-token` issues a single-use token with the model, prompt and tool locked in; the key never reaches the browser. Code in `lib/live`.
- Noor mirrors the Ta'eed assistant: a direct Gemini Live call, no tools, Urdu first with a Pakistani accent, verdict plus one-sentence reason from Gemini's own knowledge. No narration, sources or disclaimers (team decision). Still: never "safe" as a guarantee, never tell someone to stop a prescribed medicine. Emergency detection also runs on the device on every transcript.
- Live voice is an explicit, consented exception to "audio is never uploaded" (which applies to voice screening). Never store or log it; never send profile names.
- See `docs/AGENT.md`.

## Design
- Dark-first obsidian; home is a scroll story around the Sketchfab "Realistic Human Heart" by neshallads (`components/home/SketchfabHeart.tsx`, embed player, credit must stay visible; `HeartScene.tsx` is the offline fallback) with glass readouts, iOS tab bar on phones, magnifying dock + ⌘K palette on desktop (`components/nav`), logo opens the project sheet. Real 3D anatomy in the Lab: one gender-neutral muscle "mannequin" (no skin, no reproductive structures) whose muscles fade to show the organs, with pinned labels on organs at risk (`public/models/anatomy.glb` and `heart.glb`, built by `scripts/build-anatomy.mjs` from BodyParts3D; keep the credit visible). The Lab and Evidence lead with plain language; technical detail is secondary. How it works opens with a visual case study (`components/architecture/CaseStudy.tsx`). Keep animation transform/opacity only and respect reduced motion. See `docs/DESIGN.md`.

## Pharmacology engine
- `lib/pharm`: curated knowledge base (`kb.ts`), deterministic explainable rules (`engine.ts`), dose clock with Ramadan mode (`schedule.ts`), reference benchmark (`benchmark.ts`). Runs on the device. Pages: `/lab`, `/evidence`.
- When adding knowledge, cite the standard source (ACB scale, CredibleMeds, FDA CYP tables, BNF/Stockley's) and add a unit test. Never tune the engine to hide a benchmark miss.

## Commands
`npm run dev` · `npm run verify` (lint, types, unit tests, build, bundle key check, e2e).
Next.js 16 differs from older versions: read `node_modules/next/dist/docs/` before using unfamiliar APIs (`proxy.ts` replaces middleware).
