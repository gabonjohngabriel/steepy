# Implementation Plan: Steepy Hotel Hackathon Overhaul (2026)

- **Master Spec:** [../../specs/SPEC-hackathon-overhaul-2026.md](../../specs/SPEC-hackathon-overhaul-2026.md)
- **Capability Map:** [../../specs/CAPABILITY-MAP-hackathon-overhaul-2026.md](../../specs/CAPABILITY-MAP-hackathon-overhaul-2026.md)
- **Date:** 2026-12-26
- **Execution Model:** 3 Waves, 10 Parallel Subagents

---

## Architecture & Goal

Transform **Steepy Hotel** into a research-backed, hackathon-ready cozy study and wellness web game with:
1. **8 cel-shaded woodland animal visitors** (adding Capybara, Calico Cat, Shiba, Philippine Tarsier) and **diorama 3D hotel rooms** furnished from the 4 optimized user `.glb` packs (`< 500 KB` each).
2. **Frictionless cafe-to-hotel gameplay**: swap-in `[E]` action pills (zero `?`/☕ overlap), mandatory walk-to-Brew-Station crafting, ~50% post-drink real-animal hotel check-in (zero capsule NPCs, max 2 queued, 20s full-hotel wait), and resting poses.
3. **Permanent 0.8 m × 0.8 m terrace Grid Build Mode** with green/red collision overlay, `R` 90° rotation, and recentered inset tabletop/hanging slots.
4. **Clean 4-format offline/online Quiz Engine**: boilerplate/header/footer stripping, heading de-gluing, code-noise filtering, weighted randomization (`35%` MC / `25%` ID / `25%` Fill / `15%` 3-pair Matching), and auto-extracted `PdfStudyCard[]` inline study notes.
5. **6-screen Figma ACNH UI rebuild** (`FvuOOjZPRPODblupXDVQ0Y`) in Steepy Hotel's warm coffee palette (`Fredoka` + `Nunito`): Dialog, OwlPhone (transparent icons, `Clinical` on Page 1, `B`-key close fix), Nook Shopping, compact Recipe Menu grid, compact Brew/Inventory modal, and `Q`-key Radial Quick-Wheel.
6. **3-Stage PGD Clinical Health Report** (PMID 35142627): 7-day behavioral + optional physical vitals (BP AHA, Glucose ADA, BMI, meds, offline `tesseract.js` OCR), PubMed citations tab, strict "For Licensed Healthcare Professional Analysis Only" banner, English/Taglish toggle, 1-tap PDF/PNG/JSON export, and 1-click Judge Demo preset.

---

## Wave 1 — Foundation (`core-types-assets`)

*Zero cross-lane blockers; establishes shared types, store v7 migration, and Blender 3D assets.*

| Subagent / Lane | Ownership | Deliverables |
|---|---|---|
| **Subagent 1** *(this lane)* | Shared types, Store v7 & plan doc | `src/types/clinical.ts`, `src/types/wellness.ts` (8 `VisitorId`s + grid types), `src/types/quiz.ts` (`matching` + `MatchingPair` + `PdfStudyCard`), `src/types/hotel.ts` (`deskWaitSec`, `deskSlotIndex`), `src/store/useSteepStore.ts` (`STORE_VERSION = 7`, safe v6→v7 migration, new slices/actions), `src/lib/__tests__/steepStore.test.ts` |
| **Lane 1** | 4 New Animal GLBs & Portraits | Blender models `visitor_capybara.glb`, `visitor_calico_cat.glb`, `visitor_shiba.glb`, `visitor_tarsier.glb` (`<= 3,500` tris, `< 120 KB`), transparent portraits in `public/ui/sprites/` |
| **Lane 2** | Diorama Room GLB Optimization | `scripts/blender/optimize_room_packs.py` optimizing `bathtub.glb` (`< 250 KB`), `bookshelves.glb`, `tinylivingpack.glb`, and `ps1ps2_kitchen_props_assets_free.glb` into room-specific bundles (`<= 450 KB` each) + transparent `app-clinical.png` |

**Wave 1 Gate:** Shared types exported, `steepStore.test.ts` green, all GLBs `< 500 KB`.

---

## Wave 2 — Parallel Core Engines & 3D (`quiz-study-engine`, `gameplay-hotel-flow`, `grid-build-mode`, `clinical-pgd-report`)

*Runs in parallel against the Wave 1 contracts.*

| Lane | Module | Deliverables |
|---|---|---|
| **Lane 3** | `quiz-study-engine` | `src/lib/pdfQuizOffline.ts` (cross-page header/footer stripping, heading de-gluing, code-noise filter, 4-format weighted generator, `PdfStudyCard[]` extraction), `src/lib/noteQuizEngine.ts` (matching grading), `worker/gemini-quiz/` 4-format prompt, `pdfQuizOffline.test.ts` |
| **Lane 4** | `gameplay-hotel-flow` (Engine) | `src/lib/cafeEngine.ts` (8 visitors metadata), `src/lib/cafeFlow.ts` (no auto-brew, 50% hotel intent), `src/lib/hotelEngine.ts` (max 2 desk queue, 20s `deskWaitSec` timeout, real `VisitorId`), `cafeFlow.test.ts` & `hotelEngine.test.ts` |
| **Lane 5** | `gameplay-hotel-flow` (3D Scene) | `src/lib/three/courtyardScene.ts` (diorama room shells + optimized GLBs, 8 animal GLBs, zero capsule NPCs, bed/lounge/bath resting poses), `src/lib/three/guestIndicators.ts` (swap-in `[E]` exclusivity), `guestIndicators.test.ts` |
| **Lane 6** | `grid-build-mode` | `src/lib/decorCatalog.ts` (`0.8m` terrace grid coords, static blocked mask, 90° rotation, inset `counter_corner`/tabletop/hanging slots), 3D grid build overlay in `courtyardScene.ts`, `decorPlacement.test.ts` |
| **Lane 9** | `clinical-pgd-report` (Engine & OCR) | `src/lib/clinicalEngine.ts` (7-day PGD aggregation, AHA/ADA bands, PubMed citation registry, English/Taglish strings, `buildJudgeDemoData`), `src/lib/vitalsOcr.ts` (offline `tesseract.js` monitor parser), `clinicalEngine.test.ts` |

**Wave 2 Gate:** All pure domain unit tests pass (`pdfQuizOffline`, `cafeFlow`, `hotelEngine`, `guestIndicators`, `decorPlacement`, `clinicalEngine`), zero missing `Record<VisitorId, ...>` exhaustiveness errors.

---

## Wave 3 — Figma UI Integration, Clinical Export & Verification (`figma-ui-overhaul`, `clinical-pgd-report` UI)

*Converges Wave 2 engines into the 6 Figma screens and final QA.*

| Lane | Module | Deliverables |
|---|---|---|
| **Lane 7** | `figma-ui-overhaul` (Shell, Phone, Wheel, Dialog) | `src/components/game/figmaTokens.ts`, `AcDialogBox.tsx`, `GuestQuizModal.tsx` (4-format + 3-pair Matching UI), `OwlPhoneDrawer.tsx` (transparent icons, `Clinical` Page 1, `B`-key close fix), `RadialWheelOverlay.tsx` (`Q`-key 8-slice wheel), `CafeIcons.tsx` (8 animals) |
| **Lane 8** | `figma-ui-overhaul` (Brew, Recipes, Shop/Build) | `TactileBrewModal.tsx` (compact 2-column + auto-populated PDF Inline Study Notes), `RecipeBookModal.tsx` (compact multi-row tile grid + detail panel), `DecorShopBuildBar.tsx` (Nook Shopping + Grid Build Mode rotate/toggle controls), `src/App.tsx` (walk-to-brew loop + `B`/`Q` shortcuts) |
| **Lane 10** | `clinical-pgd-report` (UI & Export) + Final QA | `src/lib/clinicalExport.ts` (`jsPDF` 1-page Clinical Brief, `html-to-image` PNG summary card, JSON export), `ClinicalReportModal.tsx` (4 tabs: Clinical Brief, Vitals & OCR Log, Research & Evidence, EN/Taglish + Judge Demo button), wire `loadJudgeDemoPreset()` to `buildJudgeDemoData()`, full verification |

---

## Final Verification Gate

```powershell
npx tsc -b --noEmit
npx vitest run
npm run build
```

Plus:
- Verify all `.glb` files in `public/models/` are `< 500 KB`.
- Live browser verification of all 8 animals, diorama rooms, `[E]` swap-in exclusivity, walk-to-brew, post-drink real-animal hotel check-in, 4-format quizzes, populated brew study notes, Grid Build Mode green/red snapping, all 6 Figma screens, `B`/`Q` hotkeys, and Clinical Report PDF/PNG/JSON export with zero console errors.
