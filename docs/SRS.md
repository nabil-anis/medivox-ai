# Software Requirements Specification: MediVox AI

Version 2.0 · Software Engineering course project
Team: Muhammad Nabeel (F23CSC009), Muhammad Imran (S24CSC013)

## 1. Introduction

### 1.1 Purpose
This document states the functional and non-functional requirements of MediVox AI, a private, bilingual (English/Urdu) health screening web app with two modules: a Medicine Interaction Checker grounded in official drug labels, and an on-device Vocal Biomarker Screening.

### 1.2 Scope
MediVox is an **educational screening tool, not a medical device**. It must never diagnose a disease, name a likely disease from a voice sample, or tell anyone to start, stop or change a medicine. It is deployable on Vercel, has no database and no login, and keeps all personal data on the user's device.

### 1.3 Definitions
| Term | Meaning |
|---|---|
| F0 | Fundamental frequency (pitch), Hz |
| Jitter (local) | Mean absolute difference between consecutive glottal periods ÷ mean period, % |
| Shimmer (local) | Mean absolute difference between consecutive cycle peak amplitudes ÷ mean amplitude, % |
| HNR | Harmonics-to-noise ratio, `10·log10(r/(1−r))`, dB |
| openFDA | US FDA public API of official drug labels |
| Pair | Two ingredients from two different medicines |
| Profile | A family member's separate local data (name, age group, medicines, voice history, checks, chats) |
| PWA | Progressive Web App (installable, works offline) |

### 1.4 Users and personas
- **Ayesha (68)**, takes several medicines, prefers Urdu, uses her son's phone; needs large targets, read-aloud, and a card to show the pharmacist.
- **Bilal (24)**, student, checks his own and his parents' medicines; uses family profiles and English.
- **Evaluator / symposium visitor**: demo mode, guided tour, 3D explainer, works offline in the hall.

## 2. Overall description
- Next.js (App Router, TypeScript strict), Tailwind, Motion, react-three-fiber, Recharts; serverless API routes on Vercel; Gemini via `@google/genai` on the server only.
- Data in browser localStorage (optionally encrypted); service worker for offline use.
- Supported: current Chrome, Edge, Safari on desktop, Android and iOS, from 360 px wide.

## 3. Functional requirements

### 3.1 Medicine Interaction Checker (FR-M)
| ID | Requirement | Priority |
|---|---|---|
| FR-M1 | Add 2–6 medicines by typing (chips) or from one photo of the packets (Gemini vision). | Must |
| FR-M2 | Resolve each name to generic ingredient(s); unknown names are marked unknown, never guessed; combinations are split; international names map to US names. | Must |
| FR-M3 | The user must confirm or edit ingredients before checking. | Must |
| FR-M4 | Fetch each ingredient's openFDA label (interactions, contraindications, warnings, boxed warning). | Must |
| FR-M5 | Compare every pair using only label text; severity Mild / Moderate / Severe (AI estimate) with a plain-language reason. | Must |
| FR-M6 | Server verifies each evidence quote appears in the label; otherwise `insufficient_data`. Missing labels → `insufficient_data`. | Must |
| FR-M7 | Food, drink, alcohol and supplement notes from the labels, each with a verified quote. | Must |
| FR-M8 | Show the source (label title, date, link) for each claim. | Must |
| FR-M9 | Never display "safe"; always advise a doctor or pharmacist; severe results firm but supportive. | Must |
| FR-M10 | Photos: JPEG/PNG/WebP only, resized in the browser, size-limited, not stored. | Must |

### 3.2 Vocal Biomarker Screening (FR-V)
| ID | Requirement | Priority |
|---|---|---|
| FR-V1 | Consent: what is recorded, what is sent (numbers only), what is saved (device only). | Must |
| FR-V2 | Record 0.75 s room noise + 10 s sustained "aaah" with live waveform and countdown; AEC/NS/AGC off. | Must |
| FR-V3 | Reject silent, too short, clipped, noisy or unsteady recordings with a fix. | Must |
| FR-V4 | Compute pitch steadiness, jitter, shimmer, HNR, spectrum with harmonics, loudness, duration on the device (Web Worker). | Must |
| FR-V5 | Send only numbers and an optional note to `/api/explain-voice`; audio is never uploaded. | Must |
| FR-V6 | Result card: summary first, details on demand, rough reference values, spectrum, next steps, disclaimer. | Must |
| FR-V7 | Sample voice for demos without a microphone. | Should |

### 3.3 Voice trends (FR-T)
| ID | Requirement |
|---|---|
| FR-T1 | Save each session in the profile; chart jitter, shimmer and HNR over time. |
| FR-T2 | After ≥ 3 sessions, compare new readings with the person's own baseline; show a gentle "worth watching" note only when a measure keeps drifting in one direction across the last readings spanning ≥ 14 days. |
| FR-T3 | Careful wording, never a diagnosis, always suggest a doctor if concerned; alerts can be switched off. |

### 3.4 Language and accessibility (FR-L)
| ID | Requirement |
|---|---|
| FR-L1 | English/Urdu toggle; full right-to-left layout for Urdu; Noto Sans Arabic / Noto Naskh Arabic fonts; server renders the chosen language (no flash). |
| FR-L2 | AI answers in the chosen language; label quotes stay in English as published. |
| FR-L3 | "Listen" on every result using on-device speech synthesis, adjustable speed, clear message if no Urdu voice; drug names spelled for Urdu voices. |

### 3.5 Profiles, data and sharing (FR-D)
| ID | Requirement |
|---|---|
| FR-D1 | Family profiles (name, age group, usual medicines, voice history, checks, chats) with a quick switcher; data kept apart. |
| FR-D2 | Export all or one profile as JSON; import (validated); delete one profile (with undo) or all data. |
| FR-D3 | Printable PDF report per profile. |
| FR-D4 | Optional encryption of local data with a passphrase (Web Crypto). |
| FR-D5 | Pharmacist summary card image (medicines, highest risk, questions to ask), shared with the Web Share API (WhatsApp) or downloaded. |

### 3.6 Offline and PWA (FR-O)
| ID | Requirement |
|---|---|
| FR-O1 | Installable PWA (manifest, icons, standalone). |
| FR-O2 | Service worker caches the app shell; app opens offline. |
| FR-O3 | Offline: history, recording and on-device analysis work; AI features show a calm "needs internet" notice; checks and explanations are queued and run when the connection returns. |

### 3.7 Demo, tour, chat and 3D (FR-X)
| ID | Requirement |
|---|---|
| FR-X1 | Demo mode: clearly marked sample profile with example checks and a voice history that shows a trend alert. |
| FR-X2 | Guided tour on first visit, replayable from Settings. |
| FR-X3 | Chat about the app and basics; emergencies (English or Urdu) get emergency advice first. |
| FR-X4 | 3D explainer: overview (input → on-device analysis → Gemini → report), voice and medicine pipelines; tap a stage to explain; pause off-screen; light version on phones and low-power devices; 2D list without WebGL. |

### 3.8 Voice agent "Noor" (FR-A)
| ID | Requirement |
|---|---|
| FR-A1 | Speak (tap to talk, automatic end of speech) or type; replies are spoken (Gemini TTS or device voice); hands-free mode. |
| FR-A2 | Understand Urdu, Roman Urdu, code-switching, Pakistani colloquialisms and accents; detect intent; extract medicines, symptoms and facts. |
| FR-A3 | Reply in the language requested (16 languages listed), right to left where needed. |
| FR-A4 | Check two or more medicines with the openFDA-grounded pipeline; save the result to the profile. |
| FR-A5 | Remember medicines and facts within the conversation; ask follow-ups only when needed, never twice. |
| FR-A6 | Optional personalisation from the profile (age group, usual medicines; never the name). |
| FR-A7 | Compare alternatives by label interactions; never recommend an option with missing data; state that price/availability are unknown. |
| FR-A8 | Emergencies (English, Urdu, Roman Urdu) escalate first with call buttons; severe results escalate to a professional. |
| FR-A9 | Voice clips are not stored; memory stays in the browser tab; consent note before first use. |

## 4. Non-functional requirements
| ID | Category | Requirement | How it is verified |
|---|---|---|---|
| NFR-1 | Safety | No diagnosis, no disease names, no medicine instructions, no "safe" (English and Urdu), enforced in server code | Unit + e2e tests |
| NFR-2 | Privacy | Audio never uploaded; no server storage or logging of personal data; no trackers | Schema test, e2e request inspection, code review |
| NFR-3 | Security | Key server-only; strict nonce CSP, HSTS; zod everywhere; image magic-byte check; rate limiting | Bundle check, header tests, unit tests, threat model |
| NFR-4 | Reliability | External calls time out and retry once; invalid AI output rejected | Unit + e2e |
| NFR-5 | Accessibility | WCAG AA contrast, visible focus, screen-reader labels, scalable text, severity not by colour alone, reduced motion | Lighthouse accessibility 100, contrast calculation |
| NFR-6 | HCI | One primary action per screen, summary first, ≥ 44 px targets, primary actions in thumb zone, skeletons, undo | e2e 44 px check, review |
| NFR-7 | Performance | Lighthouse ≥ 90; animate only transform/opacity; lazy-load 3D and heavy parts | Lighthouse runs (see test plan) |
| NFR-8 | Portability | Deploys on Vercel serverless; works offline | Deployment guide, e2e offline tests |
| NFR-9 | Maintainability | TypeScript strict, lint, 95 unit + 36 e2e tests, CI | GitHub Actions |
| NFR-10 | Accuracy | 200 Hz tone within 1 Hz; jitter/shimmer within 10 % of known added values | Unit tests |

## 5. Constraints and assumptions
- Gemini model name comes from `GEMINI_MODEL`; never hard-coded.
- The discontinued RxNav interaction API is not used.
- openFDA covers US labels only; Pakistani brands may need manual ingredients.

## 6. Limitations
Voice features are not clinically validated; the app does not detect disease; openFDA labels are not a complete interaction database; Urdu wording needs native review; Urdu read-aloud depends on the device having an Urdu voice.
