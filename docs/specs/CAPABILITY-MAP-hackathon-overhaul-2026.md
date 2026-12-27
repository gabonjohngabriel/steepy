# Capability Map: Steepy Hotel Hackathon Overhaul (2026)

- **Master Spec:** [SPEC-hackathon-overhaul-2026.md](SPEC-hackathon-overhaul-2026.md)
- **Confirmed Intent:** [../intent/steepy-hotel-hackathon-overhaul-2026-12-26.md](../intent/steepy-hotel-hackathon-overhaul-2026-12-26.md)
- **Status:** Approved Phase 0 decomposition (acyclic DAG)

## Module Table

| Module ID | Responsibility | Depends On | Target Implementation Lanes (10-Subagent Ready) |
|---|---|---|---|
| `core-types-assets` | Expanded 8-animal `VisitorId` union, `QuizFormat` (+`matching`), Clinical PGD/Vitals types, 4 new Blender animal GLBs + portraits, Blender-optimized/split room furniture GLBs from user's 4 packs + diorama room shells, transparent OwlPhone app icons | — | Lane 1 (4 Blender Animals + Sprites), Lane 2 (Blender Room Dioramas + GLB Optimization) |
| `quiz-study-engine` | Clean offline PDF parser (header/footer stripping, heading de-gluing, code-noise filter), weighted 4-format randomizer (35% MC / 25% ID / 25% Fill / 15% 3-pair Matching), Gemini Worker 4-format prompt, auto-extracted PDF inline study concept cards | `core-types-assets` | Lane 3 (PDF Parser + 4-Format Engine + Worker) |
| `gameplay-hotel-flow` | Mandatory walk-to-Brew-Station order flow (no auto-brew at table), swap-in `[E]` 3D action pills (zero `?`/`E` overlap), removal of all primitive capsule NPCs, ~50% post-drink Front Desk check-in (max 2 queued, ~20s wait if full), real woodland GLB elevator + natural resting poses inside diorama rooms | `core-types-assets` | Lane 4 (Cafe-to-Hotel State Machine), Lane 5 (Three.js 3D Rooms, Indicators & Resting Poses) |
| `grid-build-mode` | Permanent terrace/garden `0.8m × 0.8m` tile-snapping grid (visible green/red cells, blocked footprint map for tables/walkways/fences/props, `R` 90° rotation) + recentered inset tabletop & hanging anchor slots | `core-types-assets` | Lane 6 (Grid Build Engine + 3D Grid Overlay + Anchors) |
| `clinical-pgd-report` | Research-backed 3-Stage PGD Clinical Health Report app (OwlPhone Page 1 + Radial Wheel) + Research Studies/PubMed citations tab + optional Physical Vitals/Meds (BP AHA, Glucose ADA, Weight, Meds, offline `tesseract.js` OCR) + strict "For Medical Professionals Only" framing + 1-tap Clinical PDF / Messenger-Viber PNG / JSON export + English/Taglish toggle + 1-click Judge Demo preset | `core-types-assets` | Lane 9 (Clinical PGD Engine + Vitals/OCR + Demo Preset), Lane 10 (PDF/PNG/JSON Export + Clinical UI + QA) |
| `figma-ui-overhaul` | 6-screen Figma ACNH UI rebuild (`FvuOOjZPRPODblupXDVQ0Y`) in Steepy Hotel warm coffee palette: Dialog (`756:23734`), OwlPhone (`756:23733`, transparent icons + `B`-key close fix), Decor Shop (`756:23735`), Recipe Menu (`756:21095`, compact tile grid fixing `3×9` strips), Compact Brew/Inventory (`756:23730` + auto-populated PDF Inline Study Notes), and `Q`-key Radial Quick-Wheel (`756:23732`) | `core-types-assets`, `quiz-study-engine`, `gameplay-hotel-flow`, `grid-build-mode`, `clinical-pgd-report` | Lane 7 (Dialog, OwlPhone, `B`-Key Fix, `Q` Radial Wheel), Lane 8 (Recipe Menu Grid, Decor Shop, Compact Brew + Inline Notes) |

## Dependency Direction & Build Order

```mermaid
flowchart LR
  A[core-types-assets] --> B[quiz-study-engine]
  A --> C[gameplay-hotel-flow]
  A --> D[grid-build-mode]
  A --> E[clinical-pgd-report]
  B --> F[figma-ui-overhaul]
  C --> F
  D --> F
  E --> F
```

**Build order:**
1. **Wave 1 (Foundation):** `core-types-assets`
2. **Wave 2 (Parallel Core Engines & 3D):** `quiz-study-engine`, `gameplay-hotel-flow`, `grid-build-mode`, `clinical-pgd-report`
3. **Wave 3 (Figma UI Integration & Verification):** `figma-ui-overhaul` → full `tsc -b`, `vitest`, `vite build`, and live browser verification.
