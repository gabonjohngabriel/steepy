# Architecture Guide

This repository uses a **feature-first modular architecture** with strict ESM-acyclic barrel boundaries, a composed Zustand store with domain slices, and automated Vitest guardrails (`src/shared/__tests__/architecture.test.ts`).

## Dependency Flow

```mermaid
flowchart TD
  App["src/app (App shell, timers, HudLayer)"]
  FeaturesUI["src/features/*/index.ts (full UI + engine + types)"]
  Store["src/store (composed Zustand slices + persistence)"]
  FeaturesEngine["src/features/*/engine (pure domain logic)"]
  FeaturesTypes["src/features/*/types (domain types)"]
  SharedUI["src/shared/ui (primitives, icons, tokens)"]
  SharedUtils["src/shared/utils & src/shared/config"]
  SharedTypes["src/shared/types (leaf primitives)"]

  App --> FeaturesUI
  App --> Store
  App --> SharedUI
  FeaturesUI --> Store
  FeaturesUI --> SharedUI
  Store --> FeaturesEngine
  Store --> FeaturesTypes
  Store --> SharedUtils
  FeaturesEngine --> FeaturesTypes
  FeaturesEngine --> SharedUtils
  FeaturesTypes --> SharedTypes
  SharedUI --> SharedTypes
  SharedUI --> SharedUtils
```

## Top-Level `src/` Structure

```text
src/
├── main.tsx                    # Vite entry point (imports { App } from '@/app')
├── index.css                   # Tailwind v4 & design tokens
├── app/                        # Application composition shell
│   ├── App.tsx                 # Top-level orchestrator
│   ├── types.ts                # ActiveQuizState, AppViewMode, tips
│   ├── hooks/useAppTimers.ts   # Clock, calm drift, ambience, toast & reminder loops
│   ├── components/HudLayer.tsx # Title, BuildModeBar, Main HUD, HealthHub, Kitchen, Hotel bar
│   └── index.ts
│
├── store/                      # Single-key persisted Zustand store (steep_and_pause_v6, v9)
│   ├── useSteepStore.ts        # Composes all 8 domain slices + persist middleware
│   ├── constants.ts            # Storage keys, rewards, safeStorage, pure helpers
│   ├── types.ts                # SteepStoreState & action input/result contracts
│   ├── persistence/            # initialState.ts, migrations.ts (v2->v9), merge.ts
│   ├── slices/                 # wellness, schedule, study, cafe, kitchen, hotel, clinical, ui
│   ├── __tests__/              # steepStore.test.ts, brewStore.test.ts
│   └── index.ts
│
├── shared/                     # Leaf-only shared foundation (no features/store/app imports)
│   ├── config/brand.ts
│   ├── types/common.ts         # VisitorId, DrinkBaseId, PlayerProfile, Lighting/DayCycle/Camera
│   ├── utils/                  # calm, dayNightCycle, dom (isTypingElement), moduleStorage, sound
│   ├── ui/                     # figmaTokens, MotionPrimitives, AcDialogBox, HintPill, KeybindPill,
│   │                           # ModalFrame, UiAssetImg, primitives/, icons/
│   └── __tests__/              # architecture.test.ts, calm.test.ts, dayNightCycle.test.ts
│
└── features/                   # 9 self-contained domain modules
    ├── cafe/                   # Brew crafting, recipes, shift flow, order stack, receipts
    ├── kitchen/                # Overcooked-style pantry, kettles, garnish, sink, combo scoring
    ├── decor/                  # Terrace grid geometry, anchor slots, catalog, build bar & shop
    ├── hotel/                  # Cutaway hotel tycoon engine (9 modules), control bar, modals
    ├── study/                  # Notes, PDF modules/reader, offline & AI quiz engines, practice
    ├── wellness/               # Burnout radar, sleep curfew, recovery rituals, schedule & sync
    ├── clinical/               # Clinical PGD engine (9 modules), OCR, wearables, HealthHub, reports
    ├── hud/                    # Top/bottom HUD, OwlPhone, radial wheel, notifications, options, title
    └── world3d/                # 2.5D spatial math (world25d/), Three.js scene/ & GLBs, Steep3DWorld
```

## The 3-Barrel Public Entrypoint Contract

Each feature under `src/features/<domain>/` exposes up to three public barrels:

| Import Path | Contains | Who May Import It |
|---|---|---|
| `@/features/<domain>/types` | TypeScript types & interfaces only | Everywhere outside `<domain>` |
| `@/features/<domain>/engine` | Pure logic & constants (zero React, zero `@/store`) | `src/store/`, other features' `engine/`, tests, UI |
| `@/features/<domain>/three` | Three.js scene controller & helpers (`world3d` only) | `src/store/` (never), UI components, tests |
| `@/features/<domain>` | Full barrel (types + engine + React components) | `src/app/` and cross-feature React components only |

**Why this matters:** Putting React components (which import `useSteepStore`) inside the same `index.ts` barrel as pure engine functions (which `useSteepStore` imports during initialization) causes ESM temporal dead zone (TDZ) cycles. Separating `/types` and `/engine` keeps the runtime dependency graph strictly acyclic.

**Internal imports:** Files *inside* `src/features/<domain>/` always use relative imports (`../engine/...`, `../types/...`), never `@/features/<domain>*`.

## Zustand Store Pattern

`src/store/useSteepStore.ts` preserves single-key `localStorage` persistence (`steep_and_pause_v6`, `STORE_VERSION = 9`, legacy v2–v5 migrations) while splitting all state actions into 8 `StateCreator<SteepStoreState, [], [], Partial<SteepStoreState>>` slices under `src/store/slices/`. Cross-cutting helpers like `buildFinishOrderPatch` take `get()` state explicitly instead of importing `useSteepStore`.

## Automated Guardrails

`src/shared/__tests__/architecture.test.ts` runs as part of `npx vitest run` and verifies:
1. Every feature folder exposes `index.ts`.
2. Legacy flat directories (`components/`, `lib/`, `types/`, `config/`) and imports to them do not exist.
3. `src/shared/` never imports from `@/features/`, `@/store/`, or `@/app/`.
4. Cross-feature imports only target public barrels (`/`, `/engine`, `/types`, `/three`).
5. No self-barrel imports inside a feature.
6. `src/store/` and `src/features/*/engine/` never import full UI barrels `@/features/<x>`, and pure `engine/`/`types/` never import `@/store/`.

## Adding a New Feature

1. Create `src/features/<name>/{types,engine,components,__tests__}/` with `types/index.ts`, `engine/index.ts`, and root `index.ts`.
2. Keep `engine/` and `types/` pure (no React, no `@/store` imports).
3. If persisted state is needed, add `src/store/slices/<name>Slice.ts` and compose it inside `src/store/useSteepStore.ts`.
4. Wire UI into `src/app/components/HudLayer.tsx` or `src/app/App.tsx`.
5. Run `npx tsc -b && npx vitest run && npm run build` — `architecture.test.ts` will verify all boundaries automatically.
