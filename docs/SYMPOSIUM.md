# MediVox at the Liaquat National AI Symposium: talking points

## One-line pitch
A bilingual (Urdu-first) medication-safety platform that combines a real-time voice pharmacist (Gemini Live) with an explainable, on-device pharmacology rule engine, evaluated openly against a reference set.

## What is technically new
1. **Hybrid reasoning**: generative AI for conversation and unlabelled items (karela, desi remedies), deterministic mechanism rules for safety-critical checks, and openFDA quote verification so the model cannot invent label text.
2. **Mechanism-level explanations**: anticholinergic burden (ACB), QT stacking, serotonin load, triple whammy, CYP450 inhibition, induction and prodrug blocking, chelation. Each finding names the mechanism, organs at risk and a practical step.
3. **Local context**: Pakistani brands (Panadol, Brufen, Risek, Amaryl), Urdu and Roman Urdu speech, local foods, and a Ramadan dose planner that follows common fasting guidance.
4. **Privacy by architecture**: engine, history and voice-screening audio never leave the device; Gemini keys never reach the browser (single-use Live tokens).
5. **Reproducible evaluation**: the benchmark runs live in the browser (`/evidence`); misses are shown.

## Current results (42 reference combinations)
Sensitivity 97%, specificity 88%, exact severity 90%, Cohen's kappa 0.85, about 0.1 ms per combination.

## Honest limitations (say these before a judge does)
- Reference set curated by the authors; not independent. Next: validate against DDInter and a pharmacist panel.
- Knowledge base covers about 100 common substances; unknown items fall back to Gemini with clear labelling.
- Educational tool, not a medical device.

## Suggested next steps (pick one or two before the symposium)
- External validation against DDInter or a hospital formulary sample, reported with confidence intervals.
- A small usability study: 10 to 20 participants, task success and SUS score, Urdu vs English.
- Latency measurements of Noor (time to first audio) on 4G in Karachi.
- A short paper: problem (polypharmacy and self-medication in Pakistan), method (hybrid engine), evaluation, limitations.
