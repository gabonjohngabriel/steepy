# Research & Prior-Art Brief — Steep & Pause (Brew-to-Learn MVP)

> **Pitch Problem:** Students juggling heavy deadlines quit manual wellness apps (average mHealth adherence is **56.0%**, [PMID 35612886](https://pubmed.ncbi.nlm.nih.gov/35612886/)) and study reactively under burnout stress. **Steep & Pause** turns your real Google Calendar into a cozy coffee shop queue: every brew surfaces one real task, Quiz/Exam/Review tasks open your local module PDF for a bounded **Focus Sip**, clustered deadlines softly dip your **Calm** meter (triggering 60s breathing nudges, never deleting progress), and healthy actions earn **Beans** for a cosmetic-only, daily-capped **1/80 pity Gacha**.

## 0. Student Burnout, Non-Punitive Gamification & Breathwork Evidence (Core Pitch Table)

| Pitch Claim | Peer-Reviewed Evidence (PubMed + OpenAlex) | How Steep & Pause Addresses It |
|---|---|---|
| **Academic burnout measurably hurts student achievement** | Meta-analysis of **100,000+ students** (Madigan & Curran, 2020, [DOI](https://doi.org/10.1007/s10648-020-09533-1) / [OpenAlex](https://openalex.org/W3019559272)) confirmed sustained academic burnout significantly lowers performance and retention. | Syncs your real schedule (Google Calendar read-only incremental poll, `.ics`, or 1-click Finals Week demo) so overload is visible before cramming spirals. |
| **Heavy schedules, deadline clusters & late-night work drive burnout** | University cross-sectional study (Liu et al., 2023, [DOI](https://doi.org/10.1186/s12909-023-04316-y) / [OpenAlex](https://openalex.org/W4372342011)) and college stress study (Barbayannis et al., 2022, [DOI](https://doi.org/10.3389/fpsyg.2022.886344) / [OpenAlex](https://openalex.org/W4281400032)) link clustered exams/deadlines and late-night routines to lower mental well-being. | `burnoutEngine` + `calm` compute a soft Calm target from deadline clusters, density, and late blocks — gently dimming the café and prompting rest. |
| **Short micro-breaks & 1-minute breathwork restore focus fast** | Meta-analysis of micro-breaks (Albulescu et al., 2022, [DOI](https://doi.org/10.1371/journal.pone.0272460) / [OpenAlex](https://openalex.org/W4293787697)), breathwork RCT meta-analysis (Fincham et al., 2023, [DOI](https://doi.org/10.1038/s41598-022-27247-y)), and 1-min cyclic sighing EMI study (2026, [DOI](https://doi.org/10.1080/10615806.2026.2659809)) prove brief pauses and structured breathing rapidly reduce acute anxiety and fatigue. | When Calm drops, customers directly ask for a **60-second Cyclic Sigh or Box Breathing** break that restores Calm and awards Beans. |
| **Users quit health apps fast — personalization & gamification sustain adherence** | Systematic review of 99 mHealth apps found only **56.0% average adherence** ([PMID 35612886](https://pubmed.ncbi.nlm.nih.gov/35612886/)); scoping review ([PMID 41496067](https://pubmed.ncbi.nlm.nih.gov/41496067/)) identified gamification, personalization, and low-friction privacy as key facilitators. | Replaces manual forms with a tactile coffee-brewing loop, local **Module Shelf** PDFs + **Focus Sip** timer, and collectible café cosmetics. |
| **Non-punitive rewards beat harsh streaks & protect mental health** | Participatory co-design ([PMID 30552080](https://pubmed.ncbi.nlm.nih.gov/30552080/)) proved users want **positive feedback without visibly losing**. | **Zero progress loss:** low Calm only dims visuals/luck; abandoning a Focus Sip loses nothing; the **1/80 pity Gacha** is cosmetic-only, zero real money, capped at 10 pulls/day with a "rest?" nudge and a hide toggle. |

---

## Archive: Downloaded Clinical PubMed Brief (Original Exploration)

> **Purpose:** Peer-reviewed clinical & HCI evidence from **PubMed** (all 10 full-text open-access PDFs downloaded locally in `research/`) plus a **Prior-Art & Capstone Comparison** to ground our architecture and strengthen the hackathon presentation.
>
> **PubMed Terms Notice:** Please check the terms at https://pubmed.ncbi.nlm.nih.gov/disclaimer/ and https://www.ncbi.nlm.nih.gov/home/about/policies/ and verify the license of each paper before redistribution.

---

## 1. Executive Evidence Summary (For Your Pitch Deck)

| Pitch Claim | Peer-Reviewed Evidence (PubMed) | How Our Prototype Addresses It |
|---|---|---|
| **The Problem: Patients quit health apps fast** | Average adherence across 99 NCD mHealth apps is only **56.0% (SD 24.4%)** ([PMID 35612886](https://pubmed.ncbi.nlm.nih.gov/35612886/)). Only **35–40%** of treated hypertensive patients reach target BP ([PMID 34855154](https://pubmed.ncbi.nlm.nih.gov/34855154/)). | Replaces cold medical forms with a warm, hand-drawn sketch Herbal Tea & Apothecary Nook where each daily check-in brews tea for a cozy woodland visitor. |
| **Why Telemedicine + 7-Day Home Tracking Works** | Nov 2026 *JAMA Network Open* multicenter RCT (`n=364`) showed **home BP monitoring + telemedicine review** reduced systolic BP by **-9.7 mm Hg** vs -5.8 mm Hg usual care (`-3.9 mm Hg` difference, `P=.03`) and diastolic BP by `-3.1 mm Hg` (`P=.02`) ([PMID 43084300](https://pubmed.ncbi.nlm.nih.gov/43084300/)). | Compiles 7 days of home logs into a **1-page clinical e-Consulta Visit Report** (PDF + Messenger/Viber-ready PNG card) with AM/PM split, averages, and AHA/ADA reference bands. |
| **Solving LMIC / Philippine Adoption Barriers** | Jan 2026 scoping review identified **privacy concerns, language barriers, cost, and tech friction** as top barriers in LMICs—and **user-friendly design, patient-provider communication, personalization, and gamification** as top facilitators ([PMID 41496067](https://pubmed.ncbi.nlm.nih.gov/41496067/)). | **100% free, offline-first, zero-login privacy** (data stays on device), **English + 1-tap Taglish toggle**, and **offline camera OCR** for BP monitors/glucometers/scales. |
| **Why Non-Punitive Cozy Design Beats Harsh Streaks** | Participatory co-design with chronic-disease patients proved users want **uplifting, positive feedback without visibly losing**, **personalization/customization**, and **clinically meaningful utility** beyond game mechanics ([PMID 30552080](https://pubmed.ncbi.nlm.nih.gov/30552080/)). | **Behavior-first rewards:** patients earn Tea Leaves for *checking in*, never punished for high BP/glucose or missed days. Critical readings trigger a calm Care Alert with e-Consulta CTA. |
| **Bridging Patient Data to Clinicians (PGD Pipeline)** | Standardized **Person-Generated Data (PGD)** requires 3 clean stages: **Acquisition** (low-friction capture + consent) → **Aggregation** (standardized ranges/trends) → **Consumption** (clinician-ready view) ([PMID 35142627](https://pubmed.ncbi.nlm.nih.gov/35142627/)). | Clean separation between **Cozy Patient Mode** (acquisition) and **Crisp Clinical Report Mode** (aggregation & clinician consumption). |
| **Filling the Adult Medication & Multi-Tracker Gap** | Systematic review of 12 medication serious games found **only 1 targeted adults** (most targeted adolescents) and almost none covered medication safety ([PMID 32347811](https://pubmed.ncbi.nlm.nih.gov/32347811/)). | Modular **Apothecary Shelf** supports adults & caregivers across **BP, Glucose, Weight, Sleep, Cycle Tracking, and Medications**—all in one warm, age-inclusive sketch UI. |
| **Cultural Warmth & Sustained Behavior Change** | Culturally grounded mobile health games improve engagement and trust ([PMID 41918965](https://pubmed.ncbi.nlm.nih.gov/41918965/)), and gamified digital health sustained **+1,775 steps/day** at follow-up over face-to-face usual care ([PMID 41328457](https://pubmed.ncbi.nlm.nih.gov/41328457/)). | Built-in **Holiday / Pasko 2026** seasonal decor (warm parol/fairy lights, salabat/spiced herbal teas) + Taglish option makes the app feel locally warm, not sterile. |

---

## 2. Downloaded Open-Access Literature (`research/`)

All 10 papers below were retrieved via **PubMed** and downloaded as open-access full-text PDFs (`main.pdf`) via `paper-finder`:

| # | Local Folder | PMID / Link | Year & Journal | License | Key Takeaway for Our Project |
|---|---|---|---|---|---|
| 1 | `research/38133907/main.pdf` | [PMID 38133907](https://pubmed.ncbi.nlm.nih.gov/38133907/) | 2023, *JMIR Serious Games* | CC BY | Scoping review of 70 chronic-disease gamification studies; notes 56% lack behavioral theory grounding—we explicitly ground ours in positive reinforcement & SDT. |
| 2 | `research/43084300/main.pdf` | [PMID 43084300](https://pubmed.ncbi.nlm.nih.gov/43084300/) | Nov 2026, *JAMA Network Open* | CC BY-NC-ND | Multicenter RCT (`n=364`): home BP self-monitoring + telemedicine significantly improved systolic (`-3.9 mm Hg`) and diastolic (`-3.1 mm Hg`) BP control at 6 months. |
| 3 | `research/41496067/main.pdf` | [PMID 41496067](https://pubmed.ncbi.nlm.nih.gov/41496067/) | Jan 2026, *Medicine* | CC BY-NC | Scoping review of hypertension mHealth in LMICs: privacy, language, cost, and usability are key barriers; gamification & provider communication are key facilitators. |
| 4 | `research/35612886/main.pdf` | [PMID 35612886](https://pubmed.ncbi.nlm.nih.gov/35612886/) | 2022, *JMIR* | CC BY | Systematic review of 99 NCD mHealth apps: average adherence is **56.0%**; personalization, stability, reminders, and gamification drive sustained adherence. |
| 5 | `research/35142627/main.pdf` | [PMID 35142627](https://pubmed.ncbi.nlm.nih.gov/35142627/) | 2022, *JMIR mHealth uHealth* | CC BY | Defines the 3-stage **PGD Integration Pipeline** (Acquisition → Aggregation → Consumption) using home BP monitoring as the primary clinical use case. |
| 6 | `research/34855154/main.pdf` | [PMID 34855154](https://pubmed.ncbi.nlm.nih.gov/34855154/) | 2022, *High Blood Press Cardiovasc Prev* | PMC OA | Reviews home BP monitoring + telemedicine: ~1/3 of hypertension is undiagnosed and only 35–40% controlled; home logs enable personalized teleconsult care. |
| 7 | `research/32347811/main.pdf` | [PMID 32347811](https://pubmed.ncbi.nlm.nih.gov/32347811/) | 2020, *JMIR Serious Games* | CC BY | Systematic review of 12 medication serious games: only 1 targeted adults; highlights huge opportunity for adult-friendly medication adherence games. |
| 8 | `research/30552080/main.pdf` | [PMID 30552080](https://pubmed.ncbi.nlm.nih.gov/30552080/) | 2018, *JMIR mHealth uHealth* | CC BY | Participatory co-design (`n=22` chronic patients): users strongly prefer **non-punitive positive feedback**, customization, and standalone clinical usefulness. |
| 9 | `research/41328457/main.pdf` | [PMID 41328457](https://pubmed.ncbi.nlm.nih.gov/41328457/) | Nov 2025, *JMIR* | CC BY | RCT (`n=50`, Kiplin) comparing gamified digital health vs hospital usual care for obesity/T2D: sustained behavioral gains (`+1,775 steps/day`) + need for personalization. |
| 10 | `research/41918965/main.pdf` | [PMID 41918965](https://pubmed.ncbi.nlm.nih.gov/41918965/) | Oct 2025, *ACM ASSETS* | CC BY | Participatory co-design of culturally grounded hypertension mobile games: culturally rooted play and storytelling significantly boost engagement and acceptance. |

---

## 3. Prior-Art & Capstone Project Comparison Matrix

How our prototype stands out from existing consumer apps, inspirations, and open-source/academic capstones:

| Product / Project | Category | What It Does Well | Gap / Limitation | How Our Prototype Wins |
|---|---|---|---|---|
| **Review Café** (Fundr Studio) | Cozy study game (Inspiration) | Cozy capybara mascot, real habit fuels a café, offline/privacy-first, no ads, camera note scanner. | Built for studying flashcards—not clinical health tracking or doctor reports. | Adapts the cozy offline habit-loop & camera scan to **everyday health** in an original **hand-drawn sketch Herbal Tea Apothecary** + adds a medical-grade 7-day e-Consulta report. |
| **mySugr** | Diabetes logging app | Playful monster mascot, estimated HbA1c, PDF doctor reports. | Narrowly focused on diabetes; requires account & subscription for full features; clinical UI feels heavy for general preventive habits. | **Modular all-around health shelf** (BP, Glucose, Weight, Sleep, Cycle, Meds), 100% free, zero-login offline privacy. |
| **Finch** | Self-care virtual pet | Zero-guilt emotional warmth, adorable bird companion, room customization. | Mental wellness / to-do focus; no structured clinical vitals (BP/glucose), no AHA/ADA safety alerts, no doctor-ready 7-day chart. | Combines Finch-level **zero-guilt warmth** with **real clinical vitals, AHA/ADA range bands, Care Alerts, and a 1-page e-Consulta report**. |
| **Habitica / Monster Manor** | RPG habit / adherence game | Strong progression loops and reward mechanics. | **Punitive mechanics** (losing HP/streaks when you miss days) trigger guilt and dropout—explicitly rejected by chronic patients in [PMID 30552080](https://pubmed.ncbi.nlm.nih.gov/30552080/). | **Behavior-first, zero-punishment design**—every check-in is rewarded regardless of high readings or missed days. |
| **Philigo** (Open-Source GitHub Capstone) | Gamified adherence prototype | Modular web prototype, offline-first, caregiver-aware. | Pediatric focus, basic flat web UI, no camera OCR, no standardized 7-day teleconsult chart export. | Built for **adults, young professionals & caregivers**, with **hand-drawn sketch aesthetics**, **offline OCR**, and **1-tap PDF/PNG e-Consulta export**. |
| **Standard Clinic Forms / Notes Apps** | Status quo in PH teleconsults | Familiar and simple to start. | High **Day-2 drop-off**, messy unformatted screenshots, no AM/PM BP aggregation, high health anxiety. | Turns 7 days of cozy 10-second check-ins into a **15-second scannable clinical report** ready for Messenger/Viber/e-Consulta. |
