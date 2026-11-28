# Test Plan: MediVox AI

## 1. Approach

| Level | Tool | Where | Count |
|---|---|---|---|
| Static | ESLint, TypeScript strict | `npm run lint`, `npm run typecheck` | whole codebase |
| Unit | Vitest | `tests/unit` | 120 tests |
| End-to-end | Playwright (Chromium, desktop + Pixel 7) | `tests/e2e` | 45 tests |
| Security | header tests, bundle key scan, threat model | `security-pwa.spec.ts`, `npm run check:bundle` | |
| Performance and accessibility | Lighthouse 12 | manual run (see §5) | |
| Manual | real key, real microphone, real phones | §6 | |

End-to-end tests run against the **production build** with Gemini and openFDA replaced by `tests/e2e/mock-server.mjs`, so real server code (validation, quote checks, safety filters) is exercised. The mock deliberately returns wrong values (a 999 Hz pitch, a "poor" quality, an invented quote, "safe" wording, an invented food note, an instruction among the card questions) to prove the server blocks them. A second server without a key tests setup messages and rate limiting. CI runs everything on each push (`.github/workflows/ci.yml`).

## 2. Unit tests (selected)

| ID | Area | Input | Expected |
|---|---|---|---|
| U1 | Pitch | 200 Hz sine at 48/44.1/16 kHz | within 1 Hz |
| U2 | Jitter/shimmer | pure tone | < 0.05 % |
| U3 | Jitter/shimmer | tones with ±0.5–2 % period, ±3–10 % amplitude | within 10 % of true |
| U4 | HNR | sine + noise at 20 dB SNR | 17–23 dB |
| U5 | Quality | silence / clipped / short / noisy / pure noise | rejected with code |
| U6 | Sample voice | synthetic 180 Hz "aaah" | passes quality, F0 within 2 Hz |
| U7 | Synonyms | paracetamol, salbutamol, salts, combinations | US generic names, split |
| U8 | Offline brands | Panadol, Augmentin 625mg | acetaminophen; amoxicillin + clavulanate |
| U9 | Quote check | exact / spacing / curly quotes / changed words / short | accept / accept / accept / reject / reject |
| U10 | Pair rules | quote missing; "safe" wording | downgraded; fixed none-found text, no "safe" |
| U11 | Food notes | one verified, one invented, one saying "safe" | only the verified one kept, with source |
| U12 | Share card | questions with an instruction and "safe" | only real questions kept |
| U13 | Schemas | bad numbers, audio field, SVG image, 7 medicines, severity "high" | rejected |
| U14 | Image check | PNG bytes claimed as PNG / JPEG bytes claimed as PNG / SVG | accept / reject / reject |
| U15 | Safety (EN) | chest pain, overdose; "sign of Parkinson's" | emergency; sentence removed |
| U16 | Safety (UR) | سینے میں درد; پارکنسن; محفوظ | emergency; removed; safe-claim detected |
| U17 | Voice post-processing | AI invents values, says "poor", names a disease | real values, app rating, sentence removed, doctor advice added |
| U18 | Trends | < 3 sessions; drift over 40 days; 3-day drift; noise; single spike; falling HNR | none; jitter alert; none; none; none; HNR alert |
| U19 | Pronunciation | Urdu text with drug names; "500 mg", "HNR" | Urdu-script names; units spoken in full |
| U20 | i18n | every key | Urdu has all keys, same placeholders, none empty |
| U21 | Store | add/switch/delete/undo profile; delete check removes queue item | correct, last profile kept |
| U22 | Export/import | JSON round-trip, profile limit, invalid file | new ids, capped, rejected |
| U23 | Encryption | right / wrong passphrase | decrypts / throws; ciphertext has no plain text |
| U24 | CSP | production / development | nonce + strict-dynamic, no unsafe-eval / eval allowed in dev only |

## 3. End-to-end tests

| ID | Spec | Scenario | Expected |
|---|---|---|---|
| E1 | chat | Home | "Welcome", profile name, 3 cards, footer, no console errors |
| E2 | chat | Streaming + reload | Markdown reply; saved in profile history; survives reload |
| E3 | chat | Emergency | reply starts with emergency advice incl. 1122 |
| E4 | chat | Upstream error, rate limit, delete + undo | friendly messages; chat restored by Undo |
| E5 | chat | No internet; over-long message | network message; 400 |
| E6 | voice | Full flow with synthetic microphone (10 s) | pitch ≈ 150 Hz; fake 999 Hz replaced; quality not "poor"; doctor advice; spectrum; **request body has only features, quality, note, language** |
| E7 | voice | Sample voice; silent; permission denied; audio sent to API | result; rejected with fix; blocked message; 400 |
| E8 | medicines | Full check with unknown brand | confirm required; Moderate; quote shown with source; fake quote downgraded; none-found text; 1 verified food note; no "safe"; saved |
| E9 | medicines | Pharmacist card | image preview; questions only (instruction removed); download `.png` |
| E10 | medicines | Photo | 2 chips from a photo; ingredients shown |
| E11 | medicines | No label; identify fails; fake image | not enough data; on-device guesses; 400 |
| E12 | urdu | Switch to Urdu | `dir="rtl"`, Urdu UI, server renders Urdu, AI answer in Urdu, Urdu severity label |
| E13 | urdu | No Urdu voice installed | clear Urdu message |
| E14 | profiles | Add profile, separation, switcher, export, delete + undo, import | data apart; JSON valid; restored; imported copy |
| E15 | profiles | Encryption and delete-all | ciphertext stored; lock screen; wrong passphrase rejected; delete-all works |
| E16 | offline | Medicine check offline → online | queued with guesses; runs on reconnect |
| E17 | offline | Voice offline → online | measured on device; explanation added later |
| E18 | offline | Service worker | page opens with network off |
| E19 | tour-demo | First-visit tour, replay | 6 steps; not shown again; replay works |
| E20 | tour-demo | Demo mode | sample profile; trend alert; sample note; severe support text; alerts can be switched off |
| E21 | how-it-works | Overview, voice, medicine tabs | steps, captions, object info, slider, play/pause, no console errors |
| E22 | how-it-works | No WebGL | 2D list works |
| E23 | missing-key | No key | setup banner; chat message; voice measurements still work |
| E24 | missing-key | API + rate limit | 503 `missing_key`; 429 after the limit |
| E25 | security-pwa | Headers | nonce CSP on every inline script, new nonce per request, HSTS, nosniff, Permissions-Policy; API `default-src 'none'`, no-store |
| E26 | security-pwa | PWA | manifest, maskable icon, icons load, service worker served |
| E27 | mobile | 360 px, English and Urdu | bottom tabs, drawer, every target ≥ 44 px, no horizontal scroll |
| E28 | mobile | 3D on phone | light version first; Load 3D works |

## 3b. Voice agent (Noor) tests

| ID | Level | Scenario | Expected |
|---|---|---|---|
| A1 | unit | memory merge, facts | no duplicates, newest kept |
| A2 | unit | plan: two medicines / one medicine / memory / profile / compare / emergency | correct tools; follow-up only when needed; emergencies skip tools |
| A3 | unit | Roman Urdu emergencies ("seene mein dard", "bohat saari goliyan kha li") vs everyday symptoms | flagged / not flagged |
| A4 | unit | comparison ranking incl. missing label data | missing data never recommended |
| A5 | unit | safety pass: "safe", diagnosis, emergency in Urdu, severe | removed, removed, 1122 first, escalated |
| A6 | unit | reply language choice; RTL table; request schema; WAV validation | as specified; names rejected |
| A7 | e2e | Roman Urdu example → grounded check, Urdu reply RTL, "safe" removed, pharmacist step, saved to profile | pass |
| A8 | e2e | follow-up then memory | asks once; checks with remembered medicine |
| A9 | e2e | "Arabic mein batao" | reply lang="ar", dir="rtl" |
| A10 | e2e | compare Panadol vs Brufen on warfarin | Panadol has fewest label interactions; price note |
| A11 | e2e | Roman Urdu emergency | emergency card with tel:1122 |
| A12 | e2e | microphone → automatic end of speech → transcript → spoken reply (Gemini TTS audio) | pass |
| A13 | e2e | phone width | no horizontal scroll; mic ≥ 44 px |

## 4. Results (last run)

- Lint: 0 problems. Type-check: 0 errors.
- Unit: **120 / 120 passed**.
- End-to-end: **45 / 45 passed** (desktop Chromium + Pixel 7 emulation).
- `check:bundle`: no key value or key access in client files.

## 5. Lighthouse (local production build, Lighthouse 12, headless Chromium)

| Page | Mode | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|---|
| Home | mobile (simulated slow 4G, 4× CPU) | 91 | 100 | 100 | 100 |
| Medicines | mobile | 91 | 100 | 96–100 | 100 |
| Voice | mobile | 90 | 100 | 96–100 | 100 |
| Settings | mobile | 90 | 100 | 100 | 100 |
| How It Works | mobile (light version first) | 89 | 100 | 100 | 100 |
| Home | desktop | 100 | 100 | 100 | 100 |
| How It Works | desktop (3D) | 98 | 100 | 100 | 100 |

Scores vary by a few points between runs and will differ on Vercel and real phones. Re-run after deployment:
```bash
npx lighthouse https://YOUR-APP.vercel.app --form-factor=mobile --view
```

## 6. Manual tests (to do with real services and devices)

| ID | Test | Expected |
|---|---|---|
| M1 | Voice screening with a real microphone, quiet room, real key | plausible F0, plain explanation in the chosen language, no disease named |
| M2 | Voice next to a fan or music | rejected as noisy or rated poor |
| M3 | Panadol + Warfarin with live openFDA | labels fetched; any interaction shows an exact quote and source link |
| M4 | Photo of real packets (good light, blurry) | names read, or a clear "could not read" message |
| M5 | Pakistani-only brand | unknown; user types the generic name |
| M6 | Urdu UI and AI answers reviewed by a native speaker | natural wording |
| M7 | Read-aloud on Android (Urdu voice installed) and iPhone | drug names understandable; speed slider works |
| M8 | Install as PWA on Android and iOS; airplane mode | opens; history and voice work; checks queue |
| M9 | WhatsApp share from Android and iOS | image shared; on desktop it downloads |
| M10 | Print report to PDF in English and Urdu | readable, correct direction |
| M11 | Keyboard only; screen reader (TalkBack/VoiceOver/NVDA) | everything reachable and announced |
| M13 | Noor with real speech: Urdu, Roman Urdu, Punjabi-accented Urdu, Arabic request | correct transcript, intent and reply language |
| M14 | Noor spoken replies with `GEMINI_TTS_MODEL` set | natural Urdu/Arabic voice |
| M12 | Wrong / exhausted API key | clear "key rejected" / "usage limit" messages |
