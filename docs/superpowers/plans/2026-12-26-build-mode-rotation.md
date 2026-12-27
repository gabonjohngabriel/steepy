# Real-Time Build Mode Rotation Implementation Plan

**Date:** 2026-12-26
**Spec:** [2026-12-26-build-mode-rotation-design.md](../specs/2026-12-26-build-mode-rotation-design.md)

## Tasks

### 1. Core Types, Catalog Helpers, Store & Unit Tests (`docs-core`)
- Add `BuildRotationMode = 'snap45' | 'free'` and optional `PlacedGridDecor.rotationDeg?: number` in `src/types/wellness.ts`.
- Add `normalizeRotationDeg`, `snapRotationDeg45`, `degToGridRotation`, `getDecorRotationDeg`, `getDecorRotationRad`, and `getFootprintSpan` in `src/lib/decorCatalog.ts`.
- Thread optional `rotationDeg` through `getFootprintCells`, `gridCellToWorld`, `getOccupiedGridCells`, and `validateGridPlacement` while keeping full backward compatibility for legacy saves.
- Update `placeDecorOnGrid` in `src/store/useSteepStore.ts` to accept optional `rotationDeg`, normalize it, derive `rotation`, and persist both fields.
- Add comprehensive unit tests in `src/lib/__tests__/decorPlacement.test.ts`.

### 2. Zero-Lag 3D Ghost Rotation (`scene-3d`)
- Track `buildRotationDeg` and `lastHoveredCoord` in `CourtyardSceneController` (`src/lib/three/courtyardScene.ts`).
- Extract `applyGridHoverAt(coord)` and expose synchronous `setBuildRotationDeg(deg)` fast path that updates ghost rotation, world position, and hover tiles immediately without rebuilding grid cell materials.
- Preserve `lastHoveredCoord` when clearing hover if needed, sync async ghost loads, and update `mountedGridDecor` / `raycastClick` to use `rotationDeg`.
- Add focused unit tests in `src/lib/__tests__/courtyardRotation.test.ts`.

### 3. UI Controls, Shortcuts & Canvas Wiring (`ui-wiring`)
- Wire `buildRotationDeg` and `buildRotationMode` through `src/App.tsx`, `src/components/game/DecorShopBuildBar.tsx`, and `src/components/game/Steep3DWorld.tsx`.
- Use `useLayoutEffect` for synchronous `setBuildRotationDeg` calls outside the heavy `updateBuildMode` effect.
- Add `[F]` toggle, `Shift+Scroll` rotation, smooth hold-`[R]` spin in Free mode, inline `0°–359°` slider, and preserve ghost visibility on `pointerleave` during placement.
- Keep `[Q]` strictly bound to Radial Wheel.

## Verification
- `npx vitest run src/lib/__tests__/decorPlacement.test.ts`
- `npx vitest run src/lib/__tests__/steepStore.test.ts`
- `npx vitest run src/lib/__tests__/courtyardRotation.test.ts`
- Full `npx vitest run`
- `npm run build` (`tsc -b && vite build`)
