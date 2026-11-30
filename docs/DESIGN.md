# Design: MediVox AI

All diagrams are Mermaid and render on GitHub. They describe the code as built.

## 1. Architecture (Vercel)

```mermaid
flowchart LR
  subgraph Device["User's device (browser / installed PWA)"]
    UI[React UI · English/Urdu · RTL]
    Store[(localStorage<br/>profiles · results · settings<br/>optional AES-GCM)]
    Worker[[Web Worker<br/>voice analysis]]
    Speech[[Speech synthesis<br/>read-aloud]]
    Canvas[[Canvas<br/>pharmacist card]]
    SW[[Service worker<br/>offline app shell]]
    Queue[Offline queue]
  end
  subgraph Vercel["Vercel"]
    Proxy[proxy.ts<br/>nonce CSP]
    API["Serverless routes<br/>/api/check · identify · explain-voice<br/>share-card · chat · health"]
    Lib[Safety layer<br/>zod · quote check · disease filter]
  end
  Gemini[[Google Gemini API]]
  FDA[[openFDA drug labels]]
  Upstash[(Upstash Redis<br/>rate limits)]

  UI <--> Store
  UI --> Worker
  UI --> Speech
  UI --> Canvas
  UI <--> Queue
  SW -.caches.-> UI
  UI -- HTTPS JSON --> Proxy --> API --> Lib
  Lib --> Gemini
  Lib --> FDA
  API --> Upstash
```

Key decisions:

| Decision | Reason |
|---|---|
| No database or login; data in localStorage | Privacy by design; spec |
| Voice analysis in a Web Worker; audio never leaves the device | Privacy; spec |
| Gemini only on the server; zod schemas for all AI output | Key safety; reliable structured output |
| Server rewrites AI output (values, quality, quotes, "safe", disease names) | Safety rules enforced in code, not trusted to the model |
| Pharmacist card drawn on canvas in the browser; `/api/share-card` only writes questions | Correct Urdu shaping; no image service needed |
| PDF via print stylesheet | Works offline; browser shapes Urdu correctly |
| Language in a cookie as well as the DOM | Server renders Urdu right-to-left on first paint |
| Placeholder data during the first render | Real content is server-rendered (good LCP) |
| DOM labels projected over the 3D canvas | Avoids a drei `Html` unmount bug with React 19 |

## 2. Use case diagram

```mermaid
flowchart LR
  user((User))
  family((Family member))
  pharm((Pharmacist))
  gemini[[Google Gemini]]
  fda[[openFDA]]

  subgraph MediVox AI
    UC1([Check medicines by text or photo])
    UC2([Confirm or edit ingredients])
    UC3([View result: severity, reason, sources, food notes])
    UC4([Record 10-second voice screen])
    UC5([View voice result and trends])
    UC6([Share pharmacist card])
    UC7([Listen to a result])
    UC8([Manage family profiles])
    UC9([Export / import / delete / encrypt data])
    UC10([Use offline with queued checks])
    UC11([Switch English / Urdu])
    UC12([Demo mode and guided tour])
    UC13([Explore 3D How It Works])
    UC14([Chat about the app])
  end

  user --- UC1 & UC4 & UC8 & UC9 & UC11 & UC12 & UC13 & UC14 & UC10
  family -. own profile .- UC8
  UC1 -->|includes| UC2 -->|includes| UC3
  UC3 -->|extends| UC6 --> pharm
  UC3 -->|extends| UC7
  UC4 -->|includes| UC5
  UC5 -->|extends| UC7
  UC1 --- gemini & fda
  UC4 --- gemini
  UC6 --- gemini
  UC14 --- gemini
```

## 3. Class diagram (main types and modules)

```mermaid
classDiagram
  class AppData {
    app: "medivox"
    version: 1
    activeProfileId: string
    settings: Settings
    queue: QueueItem[]
  }
  class Settings {
    trendAlerts: boolean
    speechRate: number
    tourDone: boolean
  }
  class Profile {
    id: string
    name: string
    ageGroup: child|teen|adult|older
    medicines: string[]
    demo?: boolean
  }
  class VoiceSession {
    id, createdAt
    features: VoiceFeatures
    quality: good|fair|poor
    userNote: string
    result: VoiceAiResult|null
    spectrum: Spectrum|null
    pending?, sample?
  }
  class MedicineCheck {
    id, createdAt
    medicines: ResolvedMedicine[]
    result: CheckResponse|null
    pending?, sample?
  }
  class Conversation {
    id, title
    messages: StoredMessage[]
  }
  class QueueItem {
    kind: check|explain-voice
    refId: string
    profileId: string
  }
  class CheckResponse {
    pairs: PairResult[]
    foodNotes: FoodNote[]
    labels: LabelSummary[]
    truncated: boolean
  }
  class PairResult {
    pair: [string,string]
    status: interaction_found|none_found_in_labels|insufficient_data
    severity: severe|moderate|mild|unknown
    explanation, evidenceQuote, source, advice
  }
  class VoiceFeatures {
    f0MeanHz, f0SdHz, jitterLocalPct
    shimmerLocalPct, hnrDb, rmsDbfs
    snrDb, periodsUsed ...
  }
  class Store {
    +initStore(defaultName)
    +update(fn)
    +unlock(passphrase)
    +enableEncryption(passphrase)
    +deleteAllData()
  }
  class GeminiClient {
    +generateJson(system, parts, schema)
    +streamChat(system, contents)
  }
  class OpenFdaClient {
    +lookupLabel(ingredient) LabelLookup
  }
  class Medicines {
    +buildPairs()
    +finalizePair()
    +finalizeFoodNotes()
    +checkMedicines(req)
  }
  class VoiceExplainer {
    +finalizeVoiceResult()
    +explainVoice(req)
  }
  class AudioAnalysis {
    +trackPitch()
    +findCycles()
    +jitterLocal()
    +shimmerLocal()
    +computeHnr()
    +assessQuality()
    +analyzeVoice()
  }
  class Trends {
    +detectTrends(points) TrendAlert[]
  }

  AppData "1" *-- "1..12" Profile
  AppData *-- Settings
  AppData *-- "0..*" QueueItem
  Profile *-- "0..*" VoiceSession
  Profile *-- "0..*" MedicineCheck
  Profile *-- "0..*" Conversation
  MedicineCheck o-- CheckResponse
  CheckResponse *-- PairResult
  VoiceSession *-- VoiceFeatures
  Store ..> AppData : persists
  Medicines ..> OpenFdaClient
  Medicines ..> GeminiClient
  VoiceExplainer ..> GeminiClient
  AudioAnalysis ..> VoiceFeatures : produces
  Trends ..> VoiceSession : reads
```

## 4. Sequence diagrams

### 4.1 Medicine check (online)

```mermaid
sequenceDiagram
  actor U as User
  participant UI as MedicineChecker
  participant ID as /api/identify
  participant CK as /api/check
  participant G as Gemini
  participant F as openFDA
  participant S as Store (device)

  U->>UI: type names or take a photo
  UI->>UI: resize photo (≤1280 px JPEG)
  UI->>ID: names or image + language
  ID->>ID: zod, rate limit, magic-byte check
  ID->>G: names/photo as data
  G-->>ID: ingredients or unknown
  ID-->>UI: medicines (US generic names)
  U->>UI: confirm / edit ingredients
  UI->>CK: medicines + language
  loop each ingredient
    CK->>F: label.json?search=openfda.generic_name:"x"
  end
  par each pair
    CK->>G: two labels as data (JSON schema)
    G-->>CK: status, severity, quote
    CK->>CK: verify quote · remove "safe" · add pharmacist advice
  and each label
    CK->>G: food/supplement notes
    CK->>CK: keep only verified quotes
  end
  CK-->>UI: pairs, food notes, labels
  UI->>S: save check in active profile
  UI-->>U: summary first, details on demand, Listen, Pharmacist card
```

### 4.2 Voice screening

```mermaid
sequenceDiagram
  actor U as User
  participant UI as VoiceCheck
  participant R as Recorder (AudioWorklet)
  participant W as Worker
  participant API as /api/explain-voice
  participant G as Gemini
  participant S as Store

  U->>UI: consent, Start
  UI->>R: getUserMedia (AEC/NS/AGC off)
  R-->>UI: 0.75 s room + 10 s voice (PCM, stays on device)
  UI->>W: samples
  W-->>UI: quality report + features + spectrum
  alt quality fails
    UI-->>U: reason + how to fix
  else ok
    UI->>S: save session (numbers only)
    UI->>API: features, quality, note, language (no audio)
    API->>G: numbers as data
    G-->>API: JSON explanation
    API->>API: overwrite values, force quality, strip disease names
    API-->>UI: result
    UI->>S: attach explanation
    UI-->>U: result card + trends (alert if drifting)
  end
```

### 4.3 Offline queue

```mermaid
sequenceDiagram
  actor U as User
  participant UI
  participant S as Store
  participant Q as QueueRunner
  participant API

  Note over U,UI: navigator.onLine = false
  U->>UI: check medicines
  UI->>UI: guess ingredients on device (brand list + synonyms)
  U->>UI: confirm
  UI->>S: save check {pending:true} + queue item
  UI-->>U: "This needs internet. Saved, will run when back online."
  Note over Q: 'online' event
  Q->>API: replay /api/check (or /api/explain-voice)
  API-->>Q: result
  Q->>S: fill in result, remove queue item
  Q-->>U: toast "A saved request has finished"
```

## 5. Activity diagrams

### 5.1 Recording quality check

```mermaid
flowchart TD
  A[Recording finished] --> B{Duration ≥ 6 s?}
  B -- no --> X1[Too short]
  B -- yes --> C{Loudness ≥ −50 dBFS?}
  C -- no --> X2[Silent]
  C -- yes --> D{Clipped ≤ 0.1 %?}
  D -- no --> X3[Clipped]
  D -- yes --> E{Room SNR ≥ 15 dB and enough voiced frames?}
  E -- no --> X4[Noisy]
  E -- yes --> F{Voiced ≥ 4 s?}
  F -- no --> X5[No steady voice]
  F -- yes --> G[Cycles → jitter, shimmer, HNR, spectrum]
  G --> H[Rate good / fair / poor] --> I[Save and explain]
  X1 & X2 & X3 & X4 & X5 --> R[Show reason and fix · Record again]
```

### 5.2 Pair safety rules

```mermaid
flowchart TD
  S[Pair a+b] --> L{Both labels found?}
  L -- no --> I1[Not enough data]
  L -- yes --> AI[Gemini reads only label text]
  AI --> V{Valid JSON for schema?}
  V -- no, after one retry --> ERR[Friendly error]
  V -- yes --> T{status}
  T -- interaction_found --> Q{Quote found word for word?}
  Q -- no --> I2[Not enough data]
  Q -- yes --> OK[Interaction · Mild/Moderate/Severe AI estimate]
  T -- none_found --> N[Fixed text: none found in labels checked...]
  T -- insufficient --> I3[Not enough data]
  OK & N & I1 & I2 & I3 --> P[Always: confirm with a doctor or pharmacist]
```

### 5.3 Voice trend alert

```mermaid
flowchart TD
  A[New session saved] --> B{≥ 3 sessions and alerts on?}
  B -- no --> Z[No alert]
  B -- yes --> C[Baseline = median of earlier readings]
  C --> D{Last readings move further from baseline each time, in the 'worse' direction?}
  D -- no --> Z
  D -- yes --> E{Change ≥ threshold and span ≥ 14 days?}
  E -- no --> Z
  E -- yes --> F["Worth watching" note · not a diagnosis · see a doctor if concerned]
```

## 6. Component diagram (front end)

```mermaid
flowchart TB
  Providers --> I18nProvider & MotionConfig & ToastProvider & StoreGate
  StoreGate --> AppShell & QueueRunner & Tour
  AppShell --> Sidebar & BottomNav & OfflineBanner & ProfileSwitcher & LangToggle
  AppShell --> Pages
  Pages --> ChatPage & MedicinesPage & VoicePage & HowItWorks & ProfilesPage & SettingsPage & PrivacyPage & ReportPage
  ChatPage --> Chat --> ChatInput & EmptyState & MessageView
  MedicinesPage --> MedicineChecker & MedicineResultCard
  MedicineResultCard --> ShareCardButton & ListenButton
  VoicePage --> VoiceCheck & VoiceResultCard & TrendPanel
  VoiceCheck --> LiveWaveform & StatusStage
  TrendPanel --> TrendCharts[TrendCharts · Recharts]
  HowItWorks --> HowItWorksCanvas[3D canvas · lazy]
```

## 7. HCI and motion decisions

- **Hierarchy**: one primary (ink pill) action per screen; results show a summary first and details behind "Show details".
- **Fitts's law**: ≥ 44 px targets (checked in e2e at 360 px); mobile bottom tab bar keeps primary actions in the thumb zone.
- **Hick's law**: three home cards; medicines flow split into add → confirm → result.
- **Recognition over recall**: usual medicines appear as one-tap chips; history lists per profile.
- **Feedback**: skeleton loaders plus a small 3D status animation; toasts with undo for deletions.
- **Accessibility**: AA contrast (`--accent-ink` #B83D06 for ember text on paper, 5.3:1); focus rings; screen-reader labels; severity shown with icon and words; `prefers-reduced-motion` respected (MotionConfig `reducedMotion="user"`, CSS, 3D camera jumps).
- **Motion**: spring transitions (Motion), shared-element active indicators (`layoutId`), staggered reveals; only `transform` and `opacity` animate; first page paint is never hidden behind an animation; 3D pauses when off-screen.


## Visual language

- **Obsidian by default** (#07070B, hairline borders, a soft violet light at the top); light theme is a cool neutral. Accent violet; four tool colours as solid gradient cards.
- **Home is a scroll story**: a pinned stage where a real WebGL capsule (violet shell, glass half full of granules) splits open and reseals as you scroll, while four lines of the story rise and lift away; then a pinned horizontal gallery slides the four tools past. Reduced motion gets a static version.
- **Navigation**: an iOS-style floating glass tab bar on phones (Home, Noor, Medicines, Lab, More); on desktop a magnifying dock (icons grow toward the cursor) plus a ⌘K command palette that searches every page and action. The top bar is slim: tapping the MediVox logo opens the project sheet (name, description, team, course, numbers, stack, credits).
- **Real anatomy**: the Lab's "Where it hits" is one gender-neutral anatomical mannequin (BodyParts3D muscles, skeleton, organs and vessels; no skin and no reproductive or perineal structures, so nothing needs hiding). A Muscles / Organs switch cross-fades the muscle layer away; with risks present it opens on the organs. Organs at risk glow, pulse and carry a pinned frosted label ("Stomach · Severe") that follows the organ as the body turns. Mouse-wheel zoom is off so the page always scrolls.
- **Hero heart**: the home story is built around a real heart (BodyParts3D) beating at 68 bpm (lub-dub envelope), turning with scroll, over a thin orbit ring. Frosted glass readouts with the project's real numbers (0.3 ms check, 21 rules, 98 substances, 97 % caught) arrive with each line of the story; a scale on the left reads out progress. No backdrop blur over WebGL.
- **Plain language first**: the Lab starts with a free-text box (ready-made cases are secondary), shows one medicine on its own as a plain profile, and puts everyday-language findings ("Warfarin could become too strong" + what to do) above the visuals; rule IDs and the engine trace sit in a collapsed "technical details" section. Evidence opens with "In simple terms" (the exam analogy, 42 answer dots). How it works opens with "Meet Ayesha", a seven-scene visual case study, with the architecture layers below as "Under the hood".
- **Type**: Fraunces display, Plus Jakarta Sans text.
- **Motion**: Lenis momentum scrolling at the display refresh rate; transform/opacity only; 3D tilt cards, colour-portal transitions, scroll-driven phases; Easter eggs (Konami / "medivox" pill rain, "chai", five taps on the capsule in the project sheet).
