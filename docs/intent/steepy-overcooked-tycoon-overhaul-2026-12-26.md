# Statement of Intent — Steepy Hotel Overcooked! Café & Tycoon Overhaul

**Date:** 2026-12-26  
**Project:** Steepy Hotel (`christmas-hackathon`)  
**Status:** Confirmed

---

## Outcome

Transform Steepy Hotel into a cohesive dual-loop cozy study-and-wellness game alongside a complete 15-bug polish sweep:

1. **Hands-On Overcooked!-Style 3D Café (Floor 1 & Outdoor Patio):**
   - Tactile, walkable station-to-station workflow along the Lobby Brew Bar:
     **Pantry → 3 Live Kettles → Garnish Counter → Carry & Serve (+ Combos) → Trash Bin & Dish Sink**.
   - Optional, non-blocking **Scholar VIP** study quizzes woven into service so studying stays inviting and unhurried.
2. **Automated Sideline Hotel Tycoon (Full Theme Hotel / `tycoon.mp4` Parity):**
   - Staff hiring, firing, and salaries for **Receptionist**, **Maid**, and **Engineer**.
   - Horizontal wing expansion (**3 → 5 room slots**) and vertical floor expansion (**Floors 2 → 6**).
   - Floor-by-floor animated 3D elevator shaft expansion.
   - **6 star-gated room/facility categories**, ghost placement preview, demolish/swap controls, live room status lights, litter & repair events.
   - **Reputation (0–1000)** and guest reviews feeding a **1–5 Star Certification** modal.
   - **4-tab analytics panel** (Budget / Rooms / Staff / Graph) plus loans with cozy non-punitive guardrails.
   - Camera zoom presets (**50% / 100% / 150%**), simulation speed controls (**⏸ / 1× / 2× / 4×**), and unobtrusive autosave toast.
3. **Complete 15-Bug Polish Sweep (Image 1 + `gameplay.mp4`):**
   - Fix stray bottom brown bar & backdrop exit desync in `DecorShopBuildBar`.
   - Fix Q radial wheel all-8-slice transform offset in `RadialWheelOverlay`.
   - Fix modal close ghost-fade in `MorningRitualModal` and lingering exit in `OwlPhoneDrawer`.
   - Fix infinite daily "Mark Read" Beans farming exploit on both Study Notes and Calm & Sleep tabs in `NotesShelfModal`.
   - Fix duplicate words, glued headings, leaked fill-in-the-blank answers, and syllabus-verb cloze prompts in `pdfQuizOffline`.
   - Fix `"Pepp..."` truncation in `TactileBrewModal` base & modifier selectors.
   - Fix PDF `Drivers:` mid-word truncation in `clinicalExport`.
   - Tighten fence bounds, obstacle footprints, Cat Cart/Planter/Table collisions, Overcooked! station IDs, and blocked Terrace Build Grid cells (Breathing Lantern, Notes Table, wider doorway apron) in `world25d` and `decorCatalog`.

## User

Students and knowledge workers who want a gentle, privacy-first study companion and calming virtual café/hotel break loop without dark patterns, guilt-tripping streaks, or high-pressure timers.

## Why Now

Gameplay captures (Image 1 and `gameplay.mp4`) surfaced 15 concrete UI, quiz-quality, collision, and economy bugs, while the current Floor 1 café and upstairs hotel loop feel under-realized compared to the target Overcooked!-style brew bar and Theme Hotel (`tycoon.mp4`) simulation depth.

## Success Criteria

- All 15 bugs resolved with regression unit tests green (`pdfQuizOffline.test.ts`, `world25d.test.ts`, `decorPlacement.test.ts`).
- Players can smoothly walk between all Floor 1 stations (Pantry, 3 Kettles, Garnish Counter, Dish Sink, Trash Bin, Schedule Desk, Patio nooks) without clipping outside fences or overlapping props.
- Notes cannot be farmed repeatedly for Beans/Calm on the same local calendar day while free re-reading stays available.
- Offline PDF quiz generation produces clean, non-duplicated, non-leaking questions with no syllabus-objective verb artifacts.
- Full Theme Hotel parity runs cleanly client-side as a sideline tycoon loop alongside the hands-on café loop.

## Constraints

- **100% client-side, privacy-first:** React 19 + TypeScript + Vite + Three.js + Zustand; all data stays in the browser (`localStorage` / `IndexedDB`).
- **Non-punitive wellness design (PMID 30552080):** Gentle pacing, neutral pauses, zero guilt-driven loss loops.
- **Existing features preserved intact:** Clinical Report / e-Consulta export, Burnout Radar, Sleep & Morning Ritual, OwlPhone, and Terrace Build Grid stay fully functional.

## Out of Scope

- Backend databases, user accounts, or cloud sync.
- Real-money transactions or monetization.
- Hard bankruptcy game-overs or save wipes.
- Medical self-diagnosis or prescription guidance.
