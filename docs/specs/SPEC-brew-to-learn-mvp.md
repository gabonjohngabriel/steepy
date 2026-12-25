# Steep & Pause — Brew-to-Learn MVP (Spec + Plan)

## Goal Description
Refocus the existing app into one tight loop: **brew coffee → a customer states a real task from your Google Calendar → you open the matching module PDF and do a Focus Sip → Calm and Beans go up → pull the gacha.** Deadlines raise burnout; low Calm makes customers ask for a breathing exercise.

**Research tie-in** ([RESEARCH_AND_PRIOR_ART.md](file:///d:/Programming/SoarByte/christmas-hackathon/research/RESEARCH_AND_PRIOR_ART.md)): average app adherence is 56% (PMID 35612886); users want non-punitive positive feedback (PMID 30552080); gamification and personalization sustain use (PMID 35612886, 41496067). So: collectible rewards for healthy actions, and no loss of progress when burnout rises.

> [!NOTE]
> Your research is clinical (BP/glucose). This pivot targets student mental health. The pitch should reuse the *adherence + non-punitive gamification* evidence, not the vitals claims. Consider adding 1–2 student-burnout sources (the repo's burnout intent doc says OpenAlex).

## Confirmed Decisions
| Topic | Decision |
|---|---|
| Health decline | Soft: Calm meter dips with deadline clusters; low Calm dims the café (slower rewards, jittery brew, worse gacha luck). Never deletes progress/coins. |
| PDF | Local **Module Shelf** (upload once, stored in IndexedDB). Quiz/Exam/Review orders require picking the matching PDF → in-app reader → **Focus Sip** (10–25 min) → reward + optional self-rating. No AI quiz. |
| Calendar | Read-only Google sign-in, incremental `syncToken` poll ~60s + on tab focus; `.ics` and "Finals Week" demo fallback. Type from title keywords (activity/quiz/exam/review/deadline), retaggable in-game. |
| Gacha | Beans only from healthy actions. Cosmetic only. ~1.6% 5★, soft pity 60, hard pity 80, persistent counter, ~10 pulls/day cap + break nudge. No real money. |
| Customers | Scripted template dialogue (no LLM). |
| Repo | Reuse 3D café, TactileBrew, Recovery/Breathing, `calendarSync`, `burnoutEngine`. Remove daily check-in, vitals/OCR, journal/report from main flow. |

## Spec

### Problem Statement
Students with heavy schedules skip wellness tools because logging feels like a chore, and they study reactively under deadline stress. Existing apps are either forms or punish missed days.

### Solution
A cozy café where the real calendar *is* the customer queue. Every brew surfaces one real task. Studying, resting and breathing are the way to earn rewards.

### User Stories
1. As a student, I want to connect Google Calendar read-only, so my real tasks appear without typing.
2. As a student, I want changes (added/moved/deleted events) to appear within about a minute, so the café is never stale.
3. As a student, I want an `.ics` import and a demo calendar, so I can use the game without Google.
4. As a student, I want events auto-classified as activity/quiz/exam/review/deadline, so orders feel relevant.
5. As a student, I want to retag a misclassified event, so the game follows my real needs.
6. As a student, I want each brew to produce a customer with one task, so brewing feels purposeful.
7. As a student, I want customers to say due dates in friendly words ("Exam in 2 days"), so I notice deadlines early.
8. As a student, I want to upload module PDFs to a shelf once, so I can reuse them.
9. As a student, I want to link a PDF to a course or event keyword, so the right module is suggested.
10. As a student, I want a customer asking for a module to prompt me to pick the PDF, so I start studying.
11. As a student, I want an in-app PDF reader, so I stay inside the game.
12. As a student, I want a Focus Sip timer (10–25 min), so study sessions are bounded.
13. As a student, I want to pause/leave a Focus Sip without penalty, so real life can interrupt.
14. As a student, I want Beans and Calm for finishing a Focus Sip, so studying feels rewarded.
15. As a student, I want activity orders to be completed by marking them done, so non-PDF tasks count.
16. As a student, I want a Calm meter that drops when deadlines cluster, so I see burnout building.
17. As a student, I want low Calm to only dim the café and gacha luck, so I'm nudged without losing progress.
18. As a student, I want customers to suggest a 60s breathing exercise when Calm is low, so I take a break.
19. As a student, I want breathing to restore Calm and give Beans, so resting is rewarded.
20. As a student, I want to earn Beans from brews, Focus Sips, breathing and completed tasks, so rewards follow healthy actions.
21. As a student, I want gacha pulls for cosmetics/regulars/recipes, so there is a collection goal.
22. As a student, I want a visible pity counter with soft pity at 60 and hard pity at 80, so the odds feel fair.
23. As a student, I want the pity counter to persist across sessions, so progress is never wasted.
24. As a student, I want a daily pull cap and a break nudge, so the loop doesn't become compulsive.
25. As a student, I want a duplicate pull to give a small Bean refund, so pulls never feel empty.
26. As a student, I want my data stored locally, so my PDFs and calendar stay private.
27. As a judge, I want a 1-click "Finals Week" demo, so I see the full loop in 60 seconds.
28. As a judge, I want a "fast-forward" demo control (skip sync wait, boost Beans), so pity can be shown live.

### Implementation Decisions
- **TaskOrder** model: `{eventId, type, title, due, moduleId?, status}`; derived from calendar events, reconciled on each sync (create/update/cancel).
- **calendarSync** extended: incremental sync (`syncToken`), 410-reset handling, poll + visibilitychange triggers; classifier = keyword table, user override persisted.
- **burnoutEngine → Calm**: reuse load features (density, deadline clusters, late blocks) to produce a Calm target; Calm modifiers are multiplicative on rewards, never subtractive on stock.
- **Customer dialogue**: template pools keyed by (task type, urgency, Calm band); breathing request when Calm < threshold.
- **ModuleShelf**: PDF blobs in IndexedDB; viewer via `pdfjs-dist` (new dependency); metadata in Zustand persisted store.
- **Focus Sip**: wall-clock timer, resumable, reward only on completion (no loss on abandon).
- **Gacha engine**: pure function `pull(state, rng) → {result, state}`; 1.6% base, linear soft-pity ramp from 60, guaranteed at 80; counter persists; duplicates refund Beans; daily cap by local date.
- **Store**: new persisted slices (orders, shelf, calm, beans, gacha). Migrate `steep_and_pause_v2` → v3.
- **UI**: HUD adds Order card, Calm meter, Beans, Module Shelf and Gacha buttons. Remove Check-In/Vitals/Journal/Report from dock.

### Testing Decisions
- Test external behaviour only (inputs → outputs), no internals.
- **Proposed seams (please confirm):** (1) **gacha engine** pure function (pity/rates/cap), (2) **order reconciliation** (calendar events → TaskOrders, incl. moved/deleted), (3) **Calm/reward calculation**. These follow the existing pure-lib tests in `src/lib/__tests__`.
- Browser verification of the full loop with the demo calendar.

### Out of Scope
Backend/accounts, real-money gacha, AI-generated quizzes, two-way calendar write, vitals/OCR/journal in the main flow, medical diagnosis, punitive mechanics.

## Risk Decisions (confirmed)
1. **Research:** pitch problem = student burnout and reactive studying under deadlines. Reuse adherence and non-punitive papers; add 2–3 student-burnout/gamification sources (OpenAlex/PubMed).
2. **Gacha:** cosmetic-only, no real money, ~10 pulls/day cap, visible "rest?" message after heavy pulling, settings toggle to hide gacha, pity never resets.
3. **OAuth:** demo calendar and `.ics` are the primary path; build and verify those first. Live Google sync is a bonus once a Client ID exists.
4. **Timeline:** keep 3D with fixed camera, one customer seat, no Build Mode work. Cut order: Calm visuals first; gacha and PDF flow are protected.

## User Review Required
> [!IMPORTANT]
> 1. Confirm the three test seams above.
> 2. Adding `pdfjs-dist` as a dependency is OK?
> 3. Google OAuth needs a Client ID that **you** create in Google Cloud (read-only Calendar scope). Without it only the demo and `.ics` paths work.

> [!WARNING]
> Gacha + "burnout declines health" is the part most likely to draw judge criticism. The cosmetic-only, capped, no-loss design is deliberate. Present it as a safeguard backed by PMID 30552080.

## Proposed Changes (phased, ~2–3 days)
1. **Core logic (TDD):** gacha engine, order reconciliation, Calm calc.
2. **Store & sync:** v3 migration, incremental sync, classifier.
3. **UI:** Order card, Module Shelf + PDF reader, Focus Sip, Calm meter, Gacha screen, dialogue.
4. **Cleanup:** remove old dock items/modals from the flow.
5. **Demo polish:** Finals Week calendar, fast-forward controls.

## Verification Plan
- `npm run test -- --run`, `npx tsc --noEmit`, `npm run build`
- Browser: demo calendar → brew → order → pick PDF → Focus Sip → Beans → pull to pity 80; edit an event and confirm the order updates within ~60s.
