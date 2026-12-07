<p align="center">
  <img src="docs/og.jpg" alt="MediVox AI: pharmacist in your pocket" width="100%">
</p>

<h1 align="center">MediVox AI</h1>

<p align="center">
  <b>A pharmacist in your pocket. Built for Pakistan.</b><br>
  Ask about your medicines in Urdu or English, out loud, and get a straight answer in seconds.
</p>

<p align="center">
  <a href="https://medivox-ai-nine.vercel.app"><b>Try it live →</b></a>
  &nbsp;·&nbsp; English / اردو &nbsp;·&nbsp; Works on any phone or laptop &nbsp;·&nbsp; Installable, works offline
</p>

> **Educational screening tool, not medical advice.** MediVox never diagnoses, never says a combination is “safe”, and never tells anyone to stop a prescribed medicine. In an emergency it shows **Rescue 1122**.

---

## Why

Many families in Pakistan take several medicines at once, plus home remedies like karela juice. Leaflets are in English and medical jargon, and pharmacists have queues. A patient on **warfarin** who buys **Brufen** for knee pain can end up with serious stomach bleeding, and nobody tells them. MediVox answers that question in the language people actually speak.

## What it does

| | Tool | What you get |
|---|---|---|
| 🎙️ | **Noor, the voice pharmacist** | Talk in Urdu or English in real time (Gemini Live). A direct verdict and one reason, in natural Pakistani Urdu, in about a second. You can interrupt her. |
| 💊 | **Medicine Checker** | Type, say or photograph medicines. Brand names become ingredients, every pair is graded **Mild / Moderate / Severe**, and claims quote the **official FDA label**, verified word for word on the server. |
| 🧪 | **Interaction Lab** | Our own pharmacology engine on the phone: **21 rules over 98 medicines, foods and herbs in ~0.3 ms**. Plain-language results first, organs at risk on a **3D anatomy model**, and a dose clock with **Ramadan mode** (Sehri/Iftar). |
| 📈 | **Voice Monitoring** | A 10-second “aaah”: pitch, jitter, shimmer and harmonics measured **on the device** and tracked over time. Audio never leaves the phone. |

Plus family profiles, a pharmacist report (PDF and share card), offline mode, light and dark themes, a guided tour and a visual “How it works” case study.

## How we know it works

- **42-case benchmark** against standard references (BNF, Stockley’s, CredibleMeds, FDA): **97% of dangerous pairs caught**, 88% specificity, Cohen’s **κ = 0.85**. It re-runs live in the browser on the Evidence page.
- **172 automated tests**: 128 unit tests (Vitest) and 44 end-to-end tests on desktop and mobile (Playwright).
- **Continuous deployment**: every push is linted, type-checked, tested and deployed on Vercel.

## Privacy and safety, enforced in code

- Profiles, history and the engine stay **on the device** (optional AES-GCM encryption). No accounts, no server database.
- The Gemini key lives **only on the server**; the browser gets single-use, short-lived tokens for live voice.
- Every request and every AI answer is validated with **zod**; label quotes are checked against the label text; per-request **CSP nonce**, HSTS and rate limiting.
- Anything uncertain is shown as **“insufficient data”**, never a guess. Emergency words in any transcript trigger the 1122 alert.

## Built with

Next.js 16 · React 19 · TypeScript · Tailwind CSS · three.js / React Three Fiber · Google Gemini (Live + Flash) · openFDA · zod · Upstash · Vitest · Playwright · Vercel

## How it fits together

```
Phone / browser                     Vercel (Next.js server)            External services
├─ Interface (EN/UR, RTL, 3D)  ───► ├─ proxy.ts (CSP, HSTS)            ├─ Gemini Live (voice)
├─ Pharmacology engine              ├─ /api/live-token ──────────────► ├─ Gemini Flash
├─ Voice processing                 ├─ /api/check ───────────────────► ├─ openFDA labels
├─ Encrypted local store            ├─ /api/identify, /explain-voice   └─ Upstash (rate limits)
└─ Service worker (offline)         └─ rate limiting + validation
        └──────── live audio over WebSocket, single-use token ────────► Gemini Live
```

## Run it locally

Requirements: Node.js 20.9+ and a Gemini API key from https://aistudio.google.com/apikey.

```bash
npm install
```
```bash
cp .env.example .env.local
```
Add `GEMINI_API_KEY` to `.env.local` (everything else is optional), then:
```bash
npm run dev
```
Open http://localhost:3000. Without a key the app still runs; AI features say they are not set up yet. Deploying: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

| Command | What it does |
|---|---|
| `npm run verify` | Everything below, in order |
| `npm run lint` · `npm run typecheck` | ESLint · strict TypeScript |
| `npm test` | 128 unit tests |
| `npm run build` · `npm run check:bundle` | Production build · proves the API key is not in the browser bundle |
| `npm run test:e2e` | 44 browser tests against a mock AI server |

## Project structure

```
app/                pages (/, /assistant, /medicines, /lab, /evidence, /voice, /how-it-works, …) and api/
components/         home, noor, medicines, lab, evidence, architecture, nav, voice, ui
lib/pharm/          knowledge base, rule engine, dose schedule, benchmark
lib/live/           Noor’s real-time voice session
lib/audio/          on-device voice features
lib/gemini/ openfda/ store/ i18n/
scripts/            anatomy model builder, bundle key check
docs/               SRS, design, threat model, test plan, user stories, deployment
tests/unit, tests/e2e
```

## Software engineering

Built with **Agile Scrum** over six two-week sprints with evolutionary prototyping: user stories with acceptance criteria on a Trello board, an IEEE-style SRS, use case, class, activity, sequence, state and ERD models, and a Definition of Done enforced by `npm run verify`. See [docs/SRS.md](docs/SRS.md), [docs/DESIGN.md](docs/DESIGN.md) and [docs/USER-STORIES.md](docs/USER-STORIES.md).

## Limitations

- An educational tool: the knowledge base still needs review by a licensed pharmacist before any clinical use.
- openFDA labels are US labels and not a complete interaction database; many Pakistani brand names are not yet recognised.
- Voice measurements change with the microphone and room and are not clinically validated; the app never names a disease.
- Noor needs an internet connection; the engine, Lab, history and profiles work offline.

## Team

Software Engineering project, Salim Habib University, Karachi (Fall 2026).

- **Muhammad Nabeel** (F23CSC009): Product Owner, interface, Noor, 3D, deployment
- **Muhammad Imran** (S24CSC013): Scrum Master, pharmacology engine, testing, Urdu

Built with help from Claude (Anthropic) as an AI pair programmer; every change was reviewed and tested by the team.

## Credits

- Hero heart: [“Realistic Human Heart”](https://sketchfab.com/3d-models/realistic-human-heart-3f8072336ce94d18b3d0d055a1ece089) by neshallads on Sketchfab, shown through Sketchfab’s embed player.
- Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0), modified by open-anatomy-3d (CC BY 4.0). See `public/models/ATTRIBUTION.md`.
- Drug labels: openFDA. AI: Google Gemini.
