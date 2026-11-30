# MediVox AI: Project Specification

**Course:** Software Engineering | **Team:** Muhammad Nabeel (F23CSC009), Muhammad Imran (S24CSC013)
**Goal:** A private, bilingual (English/Urdu) health screening web app with two modules, deployable on Vercel, polished to hackathon and symposium standard.

## 1. Modules
1. **Medicine Interaction Checker**: add medicines by typing or photo (Gemini vision). Returns severity (Mild / Moderate / Severe), a plain-language reason, and food or supplement notes. Grounded in openFDA label data, with a source shown for each claim.
2. **Vocal Biomarker Screening**: a 10-second sustained "aaah" recorded in the browser. Pitch steadiness, jitter, shimmer and harmonics are computed on-device (Web Audio API). Only the numbers go to Gemini for a plain-language explanation. Wellness screen only, never a diagnosis.

## 2. Features
- English / Urdu language toggle, with full right-to-left layout for Urdu.
- **Pharmacist summary card**: a generated image card (medicines, risk, questions to ask) shared via WhatsApp (Web Share API, with download fallback).
- **Demo mode and guided tour**: preloaded sample cases, plus a step-by-step walkthrough on first visit that can be replayed anytime.
- **3D pipeline explainer** (Three.js): an animated scene showing input, on-device analysis, Gemini and report. Tapping a stage explains it.
- **Local persistence**: history, profile and settings saved in the browser (localStorage / IndexedDB). Kept until the user clears browser or app data.
- **Export and import**: JSON export, PDF report, one-tap "delete all my data".
- Installable PWA (works on iOS and Android home screens), light and dark modes.
- **Family profiles**: separate local profiles (name, age group, medicines, voice history) with a quick profile switcher. Data is kept apart per profile, and each profile can be exported or deleted on its own.
- **Urdu and English read-aloud**: a "Listen" button on every result, using the browser's built-in speech synthesis (Web Speech API), so no audio is sent anywhere. Adjustable speed, and a clear fallback message if the device has no Urdu voice. Drug names are tested for correct pronunciation.
- **Offline mode**: a service worker caches the app shell, so the app opens without internet. Saved history, voice recording and on-device voice analysis work offline. Gemini-powered features show a calm "needs internet" notice, and queued checks run when the connection returns.
- **Voice trend alerts**: after at least three sessions, the app compares each new reading with the person's own baseline and shows a gentle "worth watching" note if a measure keeps drifting over several weeks. It uses careful wording, never a diagnosis, and always suggests speaking to a doctor if the person is concerned. Alerts can be switched off.

## 3. Experience and HCI principles
- Clear hierarchy, one primary action per screen, progressive disclosure (summary first, details on demand).
- Thumb-friendly layout, touch targets of at least 44 px, primary actions in the lower half on mobile.
- Respect Fitts's law, Hick's law and recognition over recall; plain words, no jargon.
- Immediate feedback for every action; skeleton loaders instead of spinners; forgiving undo and clear error messages.
- Accessibility: WCAG AA contrast, visible focus states, screen-reader labels, text that scales, severity never shown by colour alone.
- Calm, trustworthy tone: warm language, no alarming red walls. Severe results are firm but supportive and always point to a pharmacist or doctor.

## 4. Motion
- Animate only `transform` and `opacity` so it stays at 60 fps (and 120 Hz on supporting phones).
- Spring-based transitions (Framer Motion), shared-element page transitions, staggered reveals.
- Honour `prefers-reduced-motion`. Pause the 3D scene when off-screen. Low-power fallback for older devices.

## 5. Security and privacy
- Gemini API key only in Vercel environment variables, called through serverless API routes.
- Zod validation on every input; image type and size limits; rate limiting (Upstash).
- Strict Content Security Policy, HSTS and other security headers; no third-party trackers.
- Prompt-injection defence: user text treated as data; JSON-schema outputs only.
- Voice audio never uploaded. Local data optionally encrypted (Web Crypto). Visible privacy page and medical disclaimer.
- Threat model (STRIDE) included in the report and slides.

## 6. Architecture (Vercel-compatible)
- Next.js (App Router), TypeScript, Tailwind, Framer Motion, Three.js (react-three-fiber), Recharts.
- Serverless routes: `/api/check` (interactions), `/api/explain-voice`, `/api/share-card`.
- No database and no authentication in this version.
- Quality: Vitest unit tests, Playwright end-to-end tests, GitHub Actions CI, Lighthouse score of 90+.

## 7. Software Engineering deliverables
SRS, use-case diagram, class diagram, sequence diagrams, activity diagram, architecture diagram, threat model, test plan, user stories (Trello), deployment guide.

## 8. Build order
1. Design system and layout. 2. Interaction checker. 3. Voice recorder and analysis. 4. Language toggle and RTL. 5. Storage, family profiles, export and import. 6. Pharmacist card. 7. Read-aloud. 8. Voice trends and alerts. 9. Offline mode (PWA). 10. Demo mode and tour. 11. 3D pipeline scene. 12. Security hardening and tests. 13. Deploy and present.

## 9. Disclaimer
Educational tool. Not medical advice. Always consult a doctor or pharmacist.
