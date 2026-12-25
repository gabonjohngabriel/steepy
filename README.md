# Apothecary Vitals *(Working Title)* — Christmas Hackathon 2026 (e-Consulta Medical Clinic)

A **hand-drawn ink-and-watercolor sketch-art Herbal Tea & Apothecary Nook** web game that turns daily health tracking (**Blood Pressure, Blood Glucose, Weight, Sleep, Cycle Tracking, and Medications**) into a warm, zero-guilt daily ritual—and compiles a **crisp, zero-clutter 7-day e-Consulta Visit Report** (1-page PDF + Messenger/Viber-ready PNG card) for your next consultation.

## Why This Exists (Evidence-Backed)

- **The Problem:** Across 99 chronic-disease mHealth apps, average user adherence is only **56.0%** ([PMID 35612886](https://pubmed.ncbi.nlm.nih.gov/35612886/)) because health logging feels like a boring, anxious chore—leaving teleconsultation physicians without 7-day trend data.
- **Clinical Impact:** A Nov 2026 *JAMA Network Open* multicenter RCT (`n=364`) showed **home BP self-monitoring + telemedicine review** reduced systolic BP by **-9.7 mm Hg** vs. -5.8 mm Hg usual care (`P=.03`) ([PMID 43084300](https://pubmed.ncbi.nlm.nih.gov/43084300/)).
- **Non-Punitive Design:** Participatory co-design with chronic-disease patients confirmed users want **positive, non-punitive feedback without visibly losing**, customization, and standalone clinical usefulness ([PMID 30552080](https://pubmed.ncbi.nlm.nih.gov/30552080/)).
- **Full Research Folder:** See [research/RESEARCH_AND_PRIOR_ART.md](./research/RESEARCH_AND_PRIOR_ART.md) and all **10 downloaded open-access PubMed PDFs** inside `research/`.

## Key Features

- **Cozy Hand-Drawn Sketch Apothecary:** Ink-and-watercolor Apothecary Nook with your **Woodland Owl Herbalist**, visiting woodland neighbors, animated tea steam, unlockable decor, and a **Holiday / Pasko 2026** seasonal mode.
- **Modular 6-Tracker Apothecary Shelf:** Toggle **Blood Pressure, Blood Glucose, Weight, Sleep, Cycle Tracking, and Medications**—each mapped to its own herbal tea blend.
- **Behavior-First, Zero-Guilt Safety:** Logging always earns `+15 Tea Leaves` (never punished for high readings or missed days). Critical readings (`BP >= 180/120`, `< 90/60`, `Glucose < 70` or `>= 300`) trigger a calm **Care Alert** with e-Consulta guidance.
- **100% Offline & On-Device Privacy:** Zero login wall, zero ads, `localStorage` persistence + JSON backup/restore, and **offline in-browser camera OCR** (`tesseract.js`) with a 1-click **Try Sample BP Photo** demo button.
- **English + 1-Tap Taglish Toggle** + **Mute-able Web Audio Chimes**.
- **Crisp 7-Day e-Consulta Visit Report:** Dynamic clinical summary with 7-day averages, **AM/PM BP split**, Recharts trend lines with AHA/ADA reference bands, compact log table, and 1-tap **Download 1-Page PDF** + **Save PNG (Messenger/Viber)**.

## Quick Start

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run test -- --run
npx tsc --noEmit
npm run build
```

## Live Judge Demo Walkthrough (60 Seconds)

1. Tap **Demo** in the top-right bar → **Load 7-Day Demo Patient** to populate 7 days of realistic multi-module data and Pasko decor.
2. Tap **Scan Monitor** → **Try Sample BP Photo** to watch offline `tesseract.js` OCR read `128 / 82` (Pulse `72`) directly in the browser.
3. Tap **Demo → Simulate Critical BP (186/122)** to see the calm, non-punitive Care Alert.
4. Tap **e-Consulta Report** to switch from the cozy game into the crisp 1-page physician chart and test **Download 1-Page PDF** and **Save PNG**.
