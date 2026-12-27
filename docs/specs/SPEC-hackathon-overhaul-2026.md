# Technical Specification: Steepy Hotel Hackathon Overhaul (2026)

- **Capability Map:** [CAPABILITY-MAP-hackathon-overhaul-2026.md](CAPABILITY-MAP-hackathon-overhaul-2026.md)
- **Confirmed Intent:** [../intent/steepy-hotel-hackathon-overhaul-2026-12-26.md](../intent/steepy-hotel-hackathon-overhaul-2026-12-26.md)
- **Figma Source File:** `FvuOOjZPRPODblupXDVQ0Y` (*Animal Crossing UI Kit (Community)* — 36 user-selected nodes)
- **Research Corpus:** `research/RESEARCH_AND_PRIOR_ART.md` + 10 local PubMed OA PDFs (`research/*/main.pdf`)

---

## 1. Objective

Transform **Steepy Hotel** from a functional prototype with rough 3D rooms, overlapping prompts, noisy offline quizzes, stretched UI cards, and missing clinical export into a **hackathon-presentation-ready, research-backed cozy study & wellness web game** that:

1. **Delights visually:** Cutaway diorama 3D hotel rooms furnished from the user's 4 `.glb` packs, 8 distinct cel-shaded woodland animal visitors (including a Philippine Tarsier), and all 6 UI screens rebuilt faithfully from the user's 36 Figma nodes in Steepy Hotel's warm coffee palette.
2. **Plays cleanly with zero friction:** Swap-in `[E]` action pills (never colliding with `?`/☕), authentic walk-to-Brewing-Station crafting, real woodland animals checking into the hotel after drinking (~50% chance, zero capsule NPCs), and a permanent tile-snapping Grid Build Mode with zero overhanging/clipping props.
3. **Teaches effectively offline or online:** Clean PDF extraction (zero university header/footer pollution or heading collisions), weighted randomization across **Multiple Choice, Identification, Fill in the Blank, and 3-pair Matching**, and a compact Brew Modal with auto-populated PDF Inline Study Notes.
4. **Delivers credible clinical utility for medical professionals:** Restores and upgrades the **3-Stage Person-Generated Data (PGD) Clinical Health Report** (PMID 35142627) for students, young adults, and working Filipinos—combining 7-day burnout/sleep/stress/breathwork with optional physical vitals (BP, glucose, weight, meds + offline OCR) and peer-reviewed PubMed citations, strictly framed for licensed medical professionals' analysis/reference (not personal self-diagnosis), with 1-tap Clinical PDF, Messenger/Viber PNG, and JSON export.

### Key Assumptions Surfaced

1. **100% client-side privacy-first SPA** (React 19 + TypeScript + Vite + Three.js + Zustand `localStorage` persistence); the only server component is the existing optional Cloudflare Worker (`worker/gemini-quiz/`) for Gemini quiz generation.
2. **Fonts stay `Fredoka` (display) + `Nunito` (body)** per project convention even when porting Figma ACNH layouts (never override with Roboto).
3. **Heavy downloaded GLBs are optimized in Blender before committing to `public/models/`:** `bathtub.glb` (17.63 MB raw due to 4K PBR maps) is decimated/re-textured to `< 250 KB`, and `tinylivingpack.glb` (5.69 MB, 47 meshes) & `ps1ps2_kitchen_props_assets_free.glb` (1.51 MB, 47 meshes) are split into clean, lightweight room-specific furniture bundles (`<= 450 KB` each, `<= 6,000` triangles per room bundle).
4. **All 36 Figma nodes are used via local static assets under `public/ui/figma/` and typed CSS/SVG/React components** — zero temporary Figma CDN URLs in runtime code.
5. **Existing Zustand save state (`steep_and_pause_v6`) migrates gracefully** to `STORE_VERSION = 7` without losing saved Beans, notes, schedules, or decor.

---

## 2. Tech Stack

- **Runtime & UI:** React `19.0.0`, TypeScript `5.8.2`, Vite `6.2.5`, Tailwind CSS `4.1.3` (`@tailwindcss/vite`), Framer Motion `12.6.0`, Lucide React `0.487.0`
- **3D Graphics & Asset Pipeline:** Three.js `0.188.0`, Blender 5.2 LTS (via `blender_blender` MCP + `scripts/blender/`)
- **State & Local Persistence:** Zustand `5.0.3` (`persist` middleware, `localStorage` + IndexedDB for PDF blobs)
- **PDF, OCR, Charts & Export:** `pdfjs-dist` `6.5.438`, `tesseract.js` `6.0.1`, `recharts` `2.15.2`, `jspdf` `2.5.2`, `html-to-image` `1.11.13`
- **Testing:** Vitest `3.1.1`, `@testing-library/react` `16.2.0`, `jsdom` `26.0.0`
- **Edge Quiz Proxy (Optional Online):** Cloudflare Worker (`worker/gemini-quiz/`)

---

## 3. Commands

```powershell
# Type-check and production build (must exit 0)
npm run build

# TypeScript strict check only
npx tsc -b --noEmit

# Full unit & component test suite (single run)
npx vitest run

# Targeted module tests during development
npx vitest run src/lib/__tests__/pdfQuizOffline.test.ts src/lib/__tests__/hotelEngine.test.ts src/lib/__tests__/decorPlacement.test.ts

# Local dev server (for live browser verification)
npm run dev

# Cloudflare Worker tests
cd worker/gemini-quiz && npm test
```

---

## 4. Project Structure

```text
public/
  models/                  # Blender GLB models (8 visitors, room dioramas, optimized furniture, decor)
  ui/figma/                # Downloaded Figma SVG/PNG assets (zero expiring URLs)
  ui/phone/                # Transparent game-art OwlPhone app icons (10 icons incl. app-clinical.png)
  ui/sprites/              # Transparent character portraits (8 woodland visitors + owl)
research/
  RESEARCH_AND_PRIOR_ART.md
  <pmid>/main.pdf          # 10 peer-reviewed PubMed OA full-text studies
scripts/
  blender/                 # Blender Python generators & GLB optimizer scripts
src/
  types/
    wellness.ts            # VisitorId (8 animals), GridPlacement, DrinkRecipe, DecorItem
    quiz.ts                # QuizFormat (+matching), MatchingPair, PdfStudyCard
    hotel.ts               # HotelGuest (real VisitorId + deskWaitSec), HotelRoomSlot
    clinical.ts            # [NEW] ClinicalVitalLog, ClinicalReportData, ClinicalLanguage, PgdCitation
  lib/
    cafeEngine.ts          # 8 woodland visitors metadata + brewing evaluation
    cafeFlow.ts            # Order flow, 50% post-drink hotel intent, walk-to-brew state
    hotelEngine.ts         # Front desk queue (max 2, 20s full-hotel wait), real animal stays
    pdfQuizOffline.ts      # Clean header/footer stripping, heading de-gluing, 4-format weighted generator, PDF study cards
    noteQuizEngine.ts      # Answer grading (MC, Identification, Fill-in-Blank, Matching)
    decorCatalog.ts        # Grid coordinates, blocked zones, 90° rotation, inset tabletop/hanging slots
    clinicalEngine.ts      # [NEW] 7-day PGD aggregation, AHA/ADA classification, PubMed citations, Judge Demo seeder
    clinicalExport.ts      # [NEW] jsPDF 1-page Clinical Brief, html-to-image PNG card, JSON export
    vitalsOcr.ts           # [NEW] Offline tesseract.js BP/glucose monitor OCR parser
    three/
      courtyardScene.ts    # Diorama room shells + GLBs, 8 animal GLBs, resting poses, grid build overlay
      guestIndicators.ts   # Swap-in [E] action pills vs status badges (zero overlap)
  components/game/
    AcDialogBox.tsx        # Figma Dialog (756:23734)
    GuestQuizModal.tsx     # 4-format interactive quiz (incl. 3-pair Matching UI)
    TactileBrewModal.tsx   # Compact Figma Inventory/Brew (756:23730) + auto-populated PDF Inline Study Notes
    RecipeBookModal.tsx    # Figma Recipe Menu (756:21095) compact multi-row tile grid + detail panel
    DecorShopBuildBar.tsx  # Figma Nook Shopping (756:23735) + Grid Build Mode controls (Rotate [R], grid toggle)
    OwlPhoneDrawer.tsx     # Figma Nook Phone (756:23733), transparent icons, Clinical on Page 1, B-key close
    RadialWheelOverlay.tsx # [NEW] Figma Weapon Wheel (756:23732) bound to Q key
    ClinicalReportModal.tsx# [NEW] PGD Clinical Health Report viewer, Vitals/OCR logger, Research Studies tab, PDF/PNG/JSON export
  store/
    useSteepStore.ts       # Store v7 with grid placements, clinical vitals, PDF study cards, Judge Demo action
worker/gemini-quiz/        # Updated prompt generating all 4 formats incl. matching
```

---

## 5. Code Style & Architectural Conventions

- **Pure domain engines in `src/lib/`:** All simulation, grid math, quiz parsing, and clinical aggregation live in pure, deterministic TypeScript functions (zero React/DOM coupling) so Vitest tests run in milliseconds.
- **Explicit strict types:** Prefer discriminated unions and `readonly` arrays; avoid `any`.
- **Single-source design tokens:** All Figma colors, radii, shadows, and local asset paths live in `src/components/game/figmaTokens.ts`.
- **Example pattern (pure domain function with deterministic return type):**

```ts
export type GridPlacementCheck =
  | { ok: true; cells: readonly GridCellKey[] }
  | { ok: false; reason: 'out_of_bounds' | 'blocked_static' | 'occupied_decor' };

export function validateGridPlacement(
  item: DecorCatalogItem,
  origin: GridCoord,
  rotationQuarterTurns: 0 | 1 | 2 | 3,
  occupiedCells: ReadonlySet<GridCellKey>,
  staticBlockedCells: ReadonlySet<GridCellKey>
): GridPlacementCheck {
  const cells = footprintToGridCells(item.gridSize, origin, rotationQuarterTurns);
  for (const cell of cells) {
    if (!isWithinTerraceGrid(cell)) return { ok: false, reason: 'out_of_bounds' };
    const key = toGridKey(cell);
    if (staticBlockedCells.has(key)) return { ok: false, reason: 'blocked_static' };
    if (occupiedCells.has(key)) return { ok: false, reason: 'occupied_decor' };
  }
  return { ok: true, cells: cells.map(toGridKey) };
}
```

---

## 6. Module Specifications & Interface Contracts

### Module 1: `core-types-assets`

#### 1.1 Expanded Animal Cast (8 Total Woodland Visitors)
Extend `VisitorId` in `src/types/wellness.ts`:
```ts
export type VisitorId =
  | 'hedgehog'
  | 'fox'
  | 'rabbit'
  | 'bear'
  | 'capybara'
  | 'calico_cat'
  | 'shiba'
  | 'tarsier';
```
- **New Blender GLB characters** exported to `public/models/` (`<= 3,500` triangles, `< 120 KB`, bottom-center `(0,0,0)`, smooth rounded Animal Crossing silhouette matching existing visitors + toon-ready flat materials):
  - `visitor_capybara.glb` — **Bibo the Capybara** (chill study buddy; favorite: `matcha`, `patient`)
  - `visitor_calico_cat.glb` — **Mochi the Calico Cat** (night-owl creative; favorite: `hojicha`, `regular`)
  - `visitor_shiba.glb` — **Toby the Shiba** (energetic young professional; favorite: `espresso`, `regular`)
  - `visitor_tarsier.glb` — **Tala the Tarsier** (gentle nocturnal Filipino scholar; favorite: `ginger` / Salabat, `patient`)
- **Matching transparent portraits** in `public/ui/sprites/` (`guest-capybara.png`, `guest-calico_cat.png`, `guest-shiba.png`, `guest-tarsier.png`) + registered in `WOODLAND_VISITORS`, `GuestPortraitSvg`, `UiAssetImg`, and `VISITOR_COLOR_HEX`.

#### 1.2 Diorama 3D Hotel Rooms & Optimized User GLBs
Process the 4 user-provided `.glb` files from `c:\Users\Gab\Downloads\` in Blender (`scripts/blender/optimize_room_packs.py`):
- **`bathtub.glb` (17.63 MB raw)** → decimate + convert 4K textures to stylized cel-shaded palette materials → `public/models/room_bathtub.glb` (`< 250 KB`, `<= 3,000` tris) → mounted in **`breathing_spa`**.
- **`bookshelves.glb` (50 KB)** → normalize scale/origin + cozy wood palette → `public/models/room_bookshelf_tall.glb` → mounted in **`study_lounge`** alongside `prop_desk.glb`.
- **`tinylivingpack.glb` (5.69 MB, 47 meshes)** → extract & optimize lightweight bundles:
  - `public/models/room_living_sofa_table.glb` (Murphy loveseat + SirCumference coffee table + botanical bookends, `< 350 KB`) → **`rest_room`** & **`starlight_suite`**.
  - `public/models/room_living_media_shelf.glb` (Media unit + wall shelf accents, `< 250 KB`) → **`starlight_suite`** & **`study_lounge`**.
- **`ps1ps2_kitchen_props_assets_free.glb` (1.51 MB, 47 meshes)** → extract & optimize cozy kitchenette set:
  - `public/models/room_kitchenette_counter.glb` (Kitchen cabinets + fridge + cups + round table, `< 350 KB`) → **`tea_lounge`** and upgraded Floor 1 Lobby Brew Station backdrop!
- **Diorama Room Shell Upgrade (`courtyardScene.ts`):**
  - Every built room gets a **cutaway diorama interior** inspired by the user's reference image: distinct pastel/warm wainscot lower wall panel + trim molding rail, room-themed patterned floor tile/parquet/bath-tile canvas texture, framed wall poster/window accent, cozy overhead warm lamp, and thick cel-shaded toon outlines (`applyThickToonOutline`).
  - Zero primitive box+cylinder placeholder furniture in any room type (`tea_lounge`, `breathing_spa`, `study_lounge`, `rest_room`, `starlight_suite`).

#### 1.3 Transparent OwlPhone Icons
- Audit all 9 Page-1 OwlPhone app tiles (`notes`, `schedule`, `sleep`, `breathe`, `recipes`, `shop`, `build`, `clinical`, `settings`).
- Remove `FIGMA_PHONE_ICON_MAP` white-box PNG overrides; render clean transparent game-art icons from `public/ui/phone/app-*.png` (including new transparent `app-clinical.png` matching the exact line-weight and warm pastel palette of `app-breathe.png`, `app-build.png`, `app-sleep.png`, `app-settings.png`).

---

### Module 2: `quiz-study-engine`

#### 2.1 Clean Offline PDF Parser (`src/lib/pdfQuizOffline.ts`)
Eliminate every observed defect from Screenshots 4, 7, 8, and 9:
1. **Cross-Page Boilerplate & Header/Footer Stripping:**
   - Detect lines or top/bottom prefixes/suffixes appearing on `>= 2` pages (or matching regexes for `Page \d+`, `\d+\s*\|\s*P\s*a\s*g\s*e`, `Handout \d+`, `University`, `College of`, course codes like `IT 206 - ...`, copyright lines, roman numeral markers `I.`, `II.`, `III.`) and strip them BEFORE sentence splitting.
2. **Heading De-Gluing:**
   - Detect Title-Case / short standalone heading fragments immediately preceding a sentence (`"Polymorphism Polymorphism allows..."`, `"Methods A method is..."`, `"Classes and Objects A class is..."`) and strip duplicate leading topic phrases so prompts read cleanly (`"What is a method?"`, `"_____ allows one method to perform different actions depending on the object that calls it."`).
3. **Code-Noise & Garbage Filter:**
   - Reject sentences containing raw syntax blocks (`{ ... }`, `return `, `int `, `; }`, URLs, or `> 30%` non-alphabetic characters) from cloze/definition extraction.
   - Never blank a word if that same word still appears verbatim elsewhere in the prompt!
   - Prefer domain nouns/key terms (capitalized or defined terms, never boilerplate words like `Information`, `Communication`, `Technology`, `Example`, `Handout`).

#### 2.2 Weighted 4-Format Quiz Randomizer (`src/types/quiz.ts`, `src/lib/pdfQuizOffline.ts`, `src/lib/noteQuizEngine.ts`, `worker/gemini-quiz/`)
Extend `QuizFormat`:
```ts
export type QuizFormat =
  | 'multiple_choice'
  | 'identification'
  | 'fill_blank'
  | 'matching';

export interface MatchingPair {
  id: string;
  term: string;
  definition: string;
}

export interface NoteQuizQuestion {
  id: string;
  format: QuizFormat;
  prompt: string;
  answer: string;
  choices?: string[];
  matchingPairs?: MatchingPair[]; // 3 pairs for 'matching' format
  sourceTitle: string;
  sourceExcerpt: string;
  sourceKind: 'note' | 'schedule' | 'pdf';
  sourcePage?: number;
}
```
- **Target weighted distribution** (applied across Customer Order Quizzes, Room-Tidy Quizzes, and Practice Quizzes whenever `>= 3` concepts exist; gracefully degrades if fewer than 3 concepts):
  - `multiple_choice`: **35%** (4 distinct choices from real module definitions/concepts, never generic nonsense if real concepts exist)
  - `identification`: **25%** (concise definition prompt → player types the term; fuzzy/case-insensitive grading via `checkQuizAnswer`)
  - `fill_blank`: **25%** (clean concept sentence with key term replaced by `_____`, verified non-leaking)
  - `matching`: **15%** (quick **3-pair Matching** — click left term then right definition to pair all 3; 100% matched = correct, partial/reveal = gentle review)
- **Cloudflare Worker (`worker/gemini-quiz/src/index.ts`)**: Update system prompt and JSON validator so online Gemini quiz generation returns the same balanced mix of all 4 formats (`multiple_choice`, `identification`, `fill_blank`, `matching`).

#### 2.3 Auto-Populated PDF Inline Study Notes (`PdfStudyCard`)
```ts
export interface PdfStudyCard {
  id: string;
  term: string;
  summary: string;
  sourceTitle: string;
  sourcePage?: number;
  linkedQuestionId?: string;
}
```
- Whenever a PDF module is loaded (or Judge Demo is loaded), automatically extract clean `PdfStudyCard[]` (term + 1–2 line definition/takeaway + page number) and store them in `useSteepStore.pdfStudyCards`.
- Inside `TactileBrewModal`, the Inline Study Note deck merges **current customer's quiz concept first** + **pinned user notes** + **active PDF study cards**, so it is **never empty** when a PDF or study note exists, with `‹ / ›` flip buttons right below the cup.

---

### Module 3: `gameplay-hotel-flow`

#### 3.1 Swap-In `[E]` Action Pills (`src/lib/three/guestIndicators.ts`, `src/lib/three/courtyardScene.ts`)
- Maintain a single 3D indicator slot per guest/station.
- When `activeInteractTarget` matches a guest or station:
  - **Hide** that entity's `?`, ☕, 🛎️, or 🧹 status icon immediately.
  - **Show** a single crisp rounded `[E] <Action>` pill in its place (`E · Order`, `E · Deliver`, `E · Brew`, `E · Check In`, `E · Tidy`).
- When the owl moves out of range, restore the status icon. **Invariant:** At no frame can both an `[E]` sprite and a `?`/☕/🛎️ sprite be visible on the same entity.

#### 3.2 Mandatory Walk-to-Brew Station Loop (`src/App.tsx`, `src/lib/cafeFlow.ts`)
- Taking an order at a customer's table (`E · Order`) opens `GuestQuizModal` (if in Review Mode) and transitions the guest to `seated_ordered`.
- Clicking the confirm button (**`Take Order`** / **`Head to Brew Counter`** — NOT `"Start Brewing"` auto-opening the modal!) **closes the dialog** and leaves the owl at the table.
- A soft glowing pulse highlights the **Lobby Brewing Station** (`brew_counter`) and a brief top-center `HintPill` says: `"Order taken for Barnaby — walk to the Brew Station (E)!"`.
- Only when the owl walks within range of the **Brewing Station** and presses `E` (`E · Brew`) — or clicks the Brew Station directly (auto-walking the owl to the counter first!) — does `TactileBrewModal` open.
- After crafting and clicking `Pick Up Cup`, the owl carries the cup in 3D, walks back to the customer's table, and presses `E` (`E · Deliver`).

#### 3.3 Real Woodland Animal Post-Drink Hotel Check-In (Zero Capsule NPCs)
- **Delete all capsule/cylinder placeholder hotel guest meshes** from `courtyardScene.ts`. Every hotel guest is rendered using the real loaded GLB (`visitor_<id>.glb`) corresponding to `guest.visitorId` (all 8 animals supported!).
- **Post-drink transition (`cafeFlow.ts` + `hotelEngine.ts`):**
  - After a café customer finishes sipping (`SIP_DELIGHT_SEC` ~4.5s), roll `wantsHotelStay` at **50% probability** (provided the Front Desk queue currently has `< 2` waiting guests and `hotel.rooms.some(r => r.type !== null)`).
  - Instead of walking out the bottom gate, that **exact animal** walks smoothly to a Front Desk queue spot (`awaiting_checkin`, max 2 queued) and displays a warm key/bell indicator (`🛎️`).
  - Pressing `E` (`E · Check In`) at the Front Desk:
    - If a clean, unoccupied room exists: assigns that exact animal (`visitorId` + `name`) to the room → walks to elevator → rides up → enters room → transitions to `staying`!
    - If all rooms are full or need tidying: shows a warm dialog/hint (`"Rooms are full — tidy or build a room! Waiting 20s..."`) and starts a **20-second `deskWaitSec` timer** on that waiting guest; if a room becomes free and checked in within 20s they enter, otherwise they wave warmly and walk out the gate.
- **Natural Resting Poses inside Diorama Rooms (`courtyardScene.ts`):**
  - `rest_room` / `starlight_suite`: Animal GLB is positioned **horizontally reclined on top of the mattress** (`rotation.x = -Math.PI / 2` or cozy side-lying offset above mattress Y, head on pillow, gentle breathing bob, zero vertical clipping through the bed!).
  - `study_lounge` / `tea_lounge`: Animal GLB sits cozily on the lounge seat/chair facing the table/bookshelf with gentle reading bob.
  - `breathing_spa`: Animal GLB relaxes seated inside the optimized `room_bathtub.glb` with gentle steam particles rising!

---

### Module 4: `grid-build-mode`

#### 4.1 Permanent Terrace/Garden Snap Grid (`src/lib/decorCatalog.ts`, `src/lib/three/courtyardScene.ts`)
- Define a permanent terrace/garden build grid:
  - Cell size: **`0.8 m × 0.8 m`** covering the outdoor courtyard (`x ∈ [-6.0, 6.0]`, `z ∈ [-0.8, 5.2]`).
  - **Static Blocked Mask:** Automatically pre-compute blocked cells for all permanent fixtures (outdoor West/East café tables + stools + seating clearance, central entry walkway, hotel wall footprint, fence perimeter, trees, rocks, herb planter, cat cart).
  - **Dynamic Occupancy:** Every placed ground/arch decor item reserves its rotated grid footprint (`gridSize: { cols, rows }`, e.g., `1×1`, `2×1`, `2×2`).
  - **Visual Grid Overlay in Build Mode:** Render crisp flat tiles over the terrace when `buildMode === true`:
    - Open valid tile: soft sage outline (`#6FB07B`)
    - Hovered valid footprint: glowing emerald highlight
    - Blocked/overlapping footprint: soft coral-red warning (`#D96B52`) — placement strictly prevented.
  - **Rotation:** Press `R` (or click Rotate button in `BuildModeBar`) to rotate the previewed decor item in **90° increments** (`0 | 1 | 2 | 3` quarter turns), updating footprint dimensions live.

#### 4.2 Recentered Inset Tabletop & Hanging Slots
- Tabletop and hanging decor items continue using curated surface/hook slots, **strictly recentered inside physical mesh bounds** so zero overhang occurs:
  - `counter_corner` → shifted inward onto the flat Brew Bar top (`[-0.15, 1.02, -3.12]` — verified inside counter top X/Z bounds, eliminating Screenshot 11 overhang!).
  - `table_center` & `reading_nook` → centered on table top Y (`0.78`) with clearance from delivered cup position.
  - `porch_hook_left` & `porch_hook_right` → cleanly hung beneath the hotel archway lintel (`Y = 2.48`).
- Store persistence supports both `placedGridDecor: PlacedGridDecor[]` (ground/arch items with `{ id, decorId, col, row, rotation }`) and `placedDecor` (tabletop/hanging slots), migrating any existing ground decor seamlessly onto valid nearest grid cells on load.

---

### Module 5: `figma-ui-overhaul`

Rebuild all **6 Figma screens** from `FvuOOjZPRPODblupXDVQ0Y` using `figma-design-to-code` assets downloaded to `public/ui/figma/` and warm coffee tokens (`figmaTokens.ts`), keeping `Fredoka` + `Nunito`:

| # | Figma Screen Node | Target Component(s) | Key Visual & UX Requirements |
|---|---|---|---|
| 1 | **Dialog** (`756:23734`, `3:121`, `385:4508`) | `AcDialogBox.tsx`, `GuestQuizModal.tsx` | Organic cream bubble (`#FFFBE7`), tilted speaker name pill (`-6°`), side/embedded choice bubble with golden `#FFCC00` active highlight & Figma pointer cursor, bouncing `#FFB400` continue arrow; supports all 4 quiz formats including compact 3-pair Matching UI. |
| 2 | **Nook Phone** (`756:23733`, `7:56`) | `OwlPhoneDrawer.tsx` | Rounded cream phone chassis, clean status bar (signal, time, Calm indicator), 3×3 Page-1 grid (`Notes`, `Schedule`, `Sleep`, `Breathe`, `Recipes`, `Shop`, `Build`, **`Clinical`**, `Settings`) using **100% transparent game-art icons** (zero white boxes!), Page-2 Focus/Hotel Buffs view, AND **`B` keybind fix**: pressing `B` or `Escape` while OwlPhone (or any modal) is open closes that modal/phone and calls `e.stopPropagation()` so global `B` (Breathing Ritual) ONLY fires when no modal/drawer/phone is open. |
| 3 | **Nook Shopping** (`756:23735`, `87:1151`, `441:7116`) | `DecorShopBuildBar.tsx` | Scalloped warm cream-yellow header, crisp Bell/Bean cost tabs, diagonal-striped selected row highlight, clean 3-column card grid with zero awkward bottom scrollbar clipping (Screenshot 12 fix). |
| 4 | **Recipe Menu** (`756:21095`, `215:3917`, `555:15985`) | `RecipeBookModal.tsx` | **Fixes Screenshot 13 (`3×9` tall empty strips):** Left 60% uses a compact **3–4 column square/4:5 recipe card grid** (`aspect-[4/5]`, max-height ~150px per tile, crisp icon + short title + craft checkmark + favorite star); Right 40% uses the Figma parchment horizontal-striped **Recipe Info Panel** with dotted divider, steep sweet-spot bar, and base/garnish chips. |
| 5 | **Inventory / Brew** (`756:23730`, `54:890`) | `TactileBrewModal.tsx`, `NotesShelfModal.tsx` | Compact minimal-text 2-column card (`max-w-3xl`): Left column holds live pouring cup + compact Hold-to-Pour button + **auto-populated PDF Inline Study Note** (`‹/›` flip); Right column holds concise target recipe pills + clean ACNH-style square ingredient inventory tiles + `Pick Up Cup`. Zero long flavor paragraphs or redundant captions. |
| 6 | **Weapon Wheel** (`756:23732`, `101:1326`) | `RadialWheelOverlay.tsx` *(NEW)* | Toggle/hold `Q` (or click HUD quick-wheel pill) to open an 8-slice cozy circular ACNH wheel around screen center with pointer arrow for instant access to: **Breathe**, **Notes**, **Recipes**, **Build**, **Clinical Report**, **Shop**, **Schedule**, **OwlPhone**. |

---

### Module 6: `clinical-pgd-report`

Grounded directly in `research/RESEARCH_AND_PRIOR_ART.md` and the 10 local PubMed OA PDFs, implementing the **3-Stage Person-Generated Data (PGD) Clinical Pipeline** ([PMID 35142627](https://pubmed.ncbi.nlm.nih.gov/35142627/)):

1. **Stage 1 — Acquisition (Low-Friction, Privacy-First, Offline):**
   - Automatic passive behavioral capture from gameplay: 7-day Calendar Burnout Load vs. Recovery (`burnoutEngine`), Sleep Duration/Quality & Curfew adherence (`sleepEngine`), AM/PM Stress/Energy/Mood check-ins, Breathwork sessions (60s Cyclic Sigh / Box Breathing), Gratitude/Worry reflections, and Study Quiz accuracy.
   - **Optional Physical Vitals & Medications Tab** (`src/types/clinical.ts`, `src/lib/clinicalEngine.ts`):
     - Blood Pressure (`systolic`, `diastolic`, `pulse`, `slot: 'am' | 'pm'`) classified by **AHA/ACC Reference Bands** (*Normal `<120/80`*, *Elevated `120-129/<80`*, *Stage 1 `130-139 or 80-89`*, *Stage 2 `>=140 or >=90`*, *Hypertensive Crisis `>=180 or >=120` → calm Care Alert*).
     - Blood Glucose (`mg/dL`, `context: 'fasting' | 'post_meal' | 'random'`) classified by **ADA Reference Bands**.
     - Weight (`kg`) + optional Height (`cm`) for BMI calculation.
     - Medication Adherence checklist (`taken / scheduled` over 7 days).
     - **Offline Monitor OCR (`src/lib/vitalsOcr.ts`):** Uses local `tesseract.js` to scan uploaded/camera photos of BP monitors or glucometers completely offline (zero cloud upload) and pre-fill numeric fields for user confirmation.
2. **Stage 2 — Aggregation (`src/lib/clinicalEngine.ts`):**
   - Computes 7-day clinical summary metrics: AM vs. PM BP means, BP control % (`<130/80`), fasting/random glucose means, mean sleep hours & curfew adherence %, burnout risk zone & top drivers (deadline density, late-night blocks, back-to-back hours), breathwork adherence (sessions/week, total minutes), medication adherence %, and **non-diagnostic Clinical Attention Flags** (e.g., *"Sustained Sleep Debt < 6h (≥3 nights)"*, *"Elevated 7-Day Home BP Mean ≥ 130/80 mmHg"*, *"High Academic/Work Burnout Load (≥ 70/100)"*).
3. **Stage 3 — Clinician Consumption (`ClinicalReportModal.tsx` + `clinicalExport.ts`):**
   - Accessible 1-tap from **OwlPhone Page 1 (`Clinical`)** and **`Q` Radial Wheel**.
   - **Mandatory Prominent Clinical Framing Banner** (on-screen, in PDF, and in PNG):
     - EN: *"FOR LICENSED HEALTHCARE PROFESSIONAL ANALYSIS & CLINICAL REFERENCE ONLY — Patient-Generated Summary; Not a Standalone Personal Self-Diagnosis or Prescription."*
     - Taglish: *"PARA SA LISENSYADONG DOKTOR O HEALTHCARE PROFESSIONAL LAMANG — Patient Self-Monitoring Summary; Hindi pang-personal na self-diagnosis."*
   - **4 Clean Tabs inside `ClinicalReportModal`:**
     1. **Clinical Brief (Clinician View):** Crisp white/ink non-gamified 15-second scannable clinical report with Recharts 7-day trend chart (Load vs. Recovery + BP/Sleep), AM/PM summary table, Clinical Attention Flags, and Export toolbar (**1-Tap Printable 1-Page Clinical PDF (`jsPDF`)**, **Messenger/Viber PNG Summary Card (`html-to-image`)**, **Structured JSON Export**).
     2. **Vitals & Meds Log:** 10-second manual entry + offline `tesseract.js` monitor OCR scan + 7-day log table.
     3. **Research & Evidence (merged from `Studies`):** Interactive peer-reviewed evidence matrix citing all 10 local PubMed PMIDs (`35612886`, `43084300`, `41496067`, `35142627`, `34855154`, `32347811`, `30552080`, `38133907`, `41328457`, `41918965`) plus student burnout/breathwork studies (`Madigan & Curran 2020`, `Liu 2023`, `Barbayannis 2022`, `Albulescu 2022`, `Fincham 2023`, `2026 Cyclic Sighing EMI`).
     4. **English / Taglish Toggle** + **1-Click Judge Demo Preset** button (seeds realistic 7-day Filipino student/working-adult burnout schedule, sleep logs, AM/PM BP + glucose + meds, clean OOP study PDF with extracted concepts, unlocked diorama rooms, and active woodland guests).

---

## 7. Testing Strategy

- **Unit Tests (Vitest — `src/lib/__tests__/`):**
  - `pdfQuizOffline.test.ts`: Regression tests directly feeding the exact noisy BulSU handout text (`Bulacan State University IT 206... 3 | P a g e`, `"Polymorphism Polymorphism allows..."`, `"Methods A method is..."`, raw C++/Java code snippets) asserting **zero** header/footer questions, **zero** duplicated-word prompts, **zero** leaked answers, balanced 4-format distribution (`multiple_choice`, `identification`, `fill_blank`, `matching`), and clean `PdfStudyCard[]` extraction.
  - `cafeFlow.test.ts` & `hotelEngine.test.ts`: Verify order-taking does not auto-brew, ~50% post-drink hotel intent, max 2 desk queue, 20s full-hotel wait timeout, and real `VisitorId` preservation across all 8 animals.
  - `decorPlacement.test.ts`: Verify terrace grid snapping, static obstacle blocking, 90° rotated footprint overlap checks, and inset tabletop anchor bounds.
  - `clinicalEngine.test.ts` *(NEW)*: Verify 7-day AM/PM BP aggregation, AHA/ADA reference band classification, crisis alert trigger, burnout/sleep clinical flags, Taglish copy completeness, and Judge Demo seeder validity.
  - `guestIndicators.test.ts`: Verify swap-in `[E]` exclusivity (never overlapping `?`/☕).
- **Build & Type Verification:** `npx tsc -b --noEmit && npm run build` with zero errors.
- **Asset Size Audit:** Verify all `.glb` files under `public/models/` are `< 500 KB` each (confirming `bathtub.glb` was reduced from 17.63 MB!).
- **Live Browser Verification:** Start Vite dev server, verify with browser subagent across: (1) 8 animals + diorama rooms, (2) `[E]` swap-in + walk-to-brew + post-drink hotel check-in, (3) 4-format quiz + compact brew modal with populated inline study notes, (4) Grid Build Mode green/red snapping + centered cat figurine, (5) all 6 Figma screens including compact Recipe Menu grid + transparent OwlPhone icons + `B`-key close + `Q` Radial Wheel, (6) Clinical Report PDF/PNG/JSON generation + Judge Demo preset, with zero console errors.

---

## 8. Boundaries

- **Always do:**
  - Run `npx tsc -b --noEmit`, `npx vitest run`, and `npm run build` before claiming completion.
  - Keep all pure logic unit-tested in `src/lib/__tests__/`.
  - Use local downloaded Figma assets under `public/ui/figma/` (zero expiring Figma CDN links).
  - Preserve Steepy Hotel's `Fredoka` + `Nunito` typography and non-punitive wellness philosophy (zero progress loss or harsh penalties).
  - Credit third-party CC0/CC-BY 3D models in `.licenses/`.
- **Ask first:**
  - Adding any new npm package dependency (current `package.json` already has everything needed).
  - Deploying to Cloudflare / pushing to remote Git branches.
  - Changing the store's `localStorage` key in a way that drops existing user progress.
- **Never do:**
  - Commit API keys, secrets, or `.env` files.
  - Ship raw unoptimized 17.6 MB `bathtub.glb` directly to `public/models/`.
  - Present the Clinical Report as a personal self-diagnosis or medical prescription tool.
  - Leave primitive cylinder/capsule hotel guest meshes anywhere in `courtyardScene.ts`.
  - Remove or weaken failing unit tests to pass CI.

---

## 9. Success Criteria (Testable Acceptance Checklist)

1. **Zero `?` + `E` overlap:** Walking up to any customer, front desk guest, brew counter, or room shows exactly one `[E]` action pill and hides the underlying status bubble.
2. **Walk-to-Brew enforced:** Confirming an order/quiz at a table closes the dialog without opening `TactileBrewModal` or putting a cup in the owl's hands; brewing only starts at the Brewing Station.
3. **Real Animal Hotel Check-In:** Zero capsule NPCs exist in code or 3D scene; ~50% of finished café drinkers walk to the Front Desk (max 2 queued, ~20s wait if full), ride the lift as their exact animal GLB, and rest naturally (horizontally on beds, seated in lounges/spa).
4. **3D Diorama Rooms & 8 Animals:** All 5 room types render with diorama trim/floors/wall art + optimized GLBs (`< 500 KB` each); all 8 woodland visitors (incl. Capybara, Calico Cat, Shiba Dog, Philippine Tarsier) spawn, sit, drink, and stay in rooms cleanly.
5. **Clean 4-Format Quizzes:** Running `generateOfflineQuestions` on the BulSU handout sample produces 0 header/footer artifacts, 0 heading-glued duplicates, and includes all 4 randomized formats (`multiple_choice`, `identification`, `fill_blank`, `matching`).
6. **Compact Brew Modal + Inline Notes:** Opening the Brew Station with an active PDF displays populated Inline Study Notes (starting on the current quiz concept) with `‹/›` navigation inside a compact 2-column card.
7. **Permanent Grid Build Mode:** Entering Build Mode displays the terrace snap grid with green/red collision cells, `R` rotates 90°, blocked furniture/paths prevent placement, and `counter_corner` places the Sleepy Cat Figurine cleanly inside the counter bounds.
8. **Figma 6-Screen UI + Phone Fixes:** Recipe Book displays compact multi-row cards (not tall `3×9` strips); OwlPhone shows 100% transparent icons (zero white rectangles) with `Clinical` on Page 1; pressing `B` while OwlPhone or any modal is open closes it without opening Breathe; pressing `Q` opens the Figma Radial Quick-Wheel.
9. **Research-Backed Clinical Health Report:** Judge Demo preset populates 7-day data; Clinical Brief shows burnout/sleep/stress/breathwork + optional BP/glucose/weight/meds with AHA/ADA bands, explicit *"For Licensed Healthcare Professional Analysis Only"* banner, PubMed citations tab, English/Taglish toggle, offline OCR input, and working 1-tap PDF, PNG, and JSON downloads.
10. **Clean Verification:** `npx tsc -b --noEmit`, `npx vitest run`, and `npm run build` all pass with exit code `0`, and live browser verification confirms zero runtime/console errors.

---

## 10. Open Questions

None — all 11 design branches were resolved during the interview and verified against the codebase, 36 Figma nodes, 4 GLB files, and `research/` corpus. Any minor implementation call (exact hex shading per room theme, exact `0.8m` grid row/col counts) will be explicitly documented in the Phase 2 Implementation Plan.
