# User stories: MediVox AI

Format: *As a … I want … so that …* with acceptance criteria. Labels and lists match the Trello import file `docs/trello-user-stories.csv` (lists: Backlog, In Progress, Testing, Done). All stories below are **Done** in this build; M-labelled checks in the test plan remain for real devices.

| ID | Story | Acceptance criteria | Label | Points |
|---|---|---|---|---|
| US-01 | As a patient, I want to type my medicines as chips, so that I can check them quickly. | 2–6 names; duplicates and bad characters rejected; Enter adds a chip | Medicines | 3 |
| US-02 | As an older user, I want to photograph my medicine packets, so that I don't have to type brand names. | JPEG/PNG/WebP; resized on device; names appear as chips; photo not stored | Medicines | 5 |
| US-03 | As a user, I want to confirm or edit the ingredients, so that a wrong guess is never checked. | Unknowns flagged; check disabled until every medicine has an ingredient | Medicines | 3 |
| US-04 | As a user, I want each pair rated Mild, Moderate or Severe with a plain reason and the label quote, so that I understand why. | Severity shown with icon and words; quote verified; source link | Medicines | 8 |
| US-05 | As a user, I want food, drink and supplement notes, so that I know what to ask about. | Only notes with a verified label quote are shown | Medicines | 3 |
| US-06 | As a user, I want a pharmacist card I can send on WhatsApp, so that I can ask the right questions. | Image with medicines, highest risk, 3–5 questions; Share or download | Sharing | 5 |
| US-07 | As a user, I want to record a 10-second "aaah" and get a simple explanation, so that I can track my voice. | Consent; waveform; quality checks; numbers only sent; result card | Voice | 8 |
| US-08 | As a privacy-conscious user, I want my audio never to leave my phone. | API rejects any audio field; analysis in a worker | Privacy | 2 |
| US-09 | As a regular user, I want my voice trends and a gentle note if something keeps drifting, so that I know when to see a doctor. | ≥ 3 sessions; drift over ≥ 14 days; never a diagnosis; can be turned off | Voice | 5 |
| US-10 | As an Urdu speaker, I want the whole app in Urdu, right to left. | Toggle; RTL layout; clear Urdu font; AI answers in Urdu | Language | 8 |
| US-11 | As a user with low vision, I want results read aloud in my language. | Listen button; speed setting; message if no Urdu voice | Accessibility | 3 |
| US-12 | As a carer, I want separate profiles for my family. | Add, edit, switch, export, delete with undo; data kept apart | Profiles | 5 |
| US-13 | As a user, I want to export, import, encrypt or delete my data. | JSON export/import; passphrase lock; delete all | Privacy | 5 |
| US-14 | As a user, I want a PDF report to take to my doctor. | Printable report per profile, English or Urdu | Sharing | 2 |
| US-15 | As a user in a weak-signal area, I want the app to work offline. | PWA install; app shell cached; checks queued and run later | Offline | 8 |
| US-16 | As a presenter, I want demo mode and a guided tour. | Sample profile clearly marked; tour on first visit, replayable | Demo | 3 |
| US-17 | As a student, I want a 3D explanation of how it works. | Overview, voice and medicine pipelines; tap a stage; light version on phones | Education | 8 |
| US-18 | As anyone in danger, I want emergency advice first if I describe an emergency. | English and Urdu triggers; Rescue 1122 shown first | Safety | 2 |
| US-20 | As an Urdu speaker, I want to ask Noor out loud about my medicines, even in Roman Urdu mixed with English, and hear the answer in my language. | Voice in/out; Roman Urdu and code-switching understood; reply in requested language; grounded check saved | Voice agent | 13 |
| US-21 | As a caregiver, I want Noor to remember what we discussed and only ask what it needs. | Medicines remembered across turns; one follow-up when needed; never repeated | Voice agent | 5 |
| US-22 | As a user on warfarin, I want to know which of two painkillers has fewer label interactions. | Comparison card; missing data never recommended; price not claimed | Voice agent | 5 |
| US-19 | As the team, we want strict security and CI. | CSP nonce, HSTS, rate limits, zod; CI runs lint, tests, build, e2e | Security | 5 |
