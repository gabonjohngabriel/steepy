# Real-Time Build Mode Rotation Design

**Date:** 2026-12-26
**Scope:** Terrace grid build mode (`0.8m` cell grid, `14 × 7` cells)

## Intent
Enable zero-lag, real-time decor rotation while placing items in Build Mode, supporting both **45° Snap** and **Free Angle** rotation on the existing `0.8m` terrace grid.

## Root Cause
Previously, `CourtyardSceneController.updateBuildMode()` cleared `lastHoverKey` without immediately updating `gridGhostContainer` or the hover footprint tile meshes. As a result, rotating a selected decor item left the 3D ghost frozen at the previous angle until the next `pointermove` event fired, and every rotation pass risked rebuilding all 98 grid cell materials and re-checking ghost model loading.

## Approaches Considered
1. **45° Snap + Free Rotation on the `0.8m` grid (Selected)** — Preserves fast, legible grid placement and deterministic collision checks while unlocking diagonal and arbitrary angles with synchronous ghost updates.
2. **45° Snap only** — Simpler UI, but limits aesthetic placement of angled props like lanterns, rugs, and drying racks.
3. **Full off-grid free placement (`x, z`)** — Out of scope for this iteration; adds arbitrary polygon collision complexity and breaks save migration guarantees.

## Controls
- **`[F]` / Mode Pill:** Toggle between `45° Snap` and `Free Angle` (switching back to `45° Snap` snaps the current angle to the nearest 45° increment).
- **`[R]` / `Shift+[R]`:**
  - In `45° Snap` mode: step `+45°` / `-45°`.
  - In `Free` mode: tap for `+5°` / `-5°`; hold for smooth continuous `120°/s` rotation.
- **`Shift+Scroll`:** Rotate in place (`±45°` in Snap, `±5°` in Free) while preventing camera zoom.
- **`0°–359°` Range Slider:** Shown inline in `BuildModeBar` during `Free` mode for mouse-only scrubbing.
- **`[Q]`:** Reserved strictly for the Radial Wheel (unchanged).

## Data Model & Footprint Rules
- `PlacedGridDecor` gains optional `rotationDeg?: number` normalized into `[0, 360)`.
- Legacy saves omitting `rotationDeg` fall back deterministically to `rotation * 90`.
- `rotation: GridRotation` (`0 | 1 | 2 | 3`) continues to be stored alongside `rotationDeg`, derived via `degToGridRotation(rotationDeg)`.
- Rectangular `2 × 1` items (`herb_rack`, `flower_box`) expand their occupied grid span to `2 × 2` on diagonal octants (`45°`, `135°`, `225°`, `315°`, i.e., `octant % 2 === 1`). Square items (`1 × 1`, `2 × 2`) keep their dimensions across all angles.
- Vertical octants (`90°`, `270°`) swap `cols` and `rows`; horizontal octants (`0°`, `180°`) keep `{ cols, rows }`.

## Non-Goals
- Off-grid `(x, z)` placement or arbitrary polygon hitboxes.
- Rotating already-placed decor in place without picking it up / replacing it.
