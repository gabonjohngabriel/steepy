# Steepy Hotel Polish Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the play-blocking bugs, make Review Mode quiz you on your own PDFs, make hotel rentals visible and interactive, then upgrade the 3D and UI with Blender and the Animal Crossing Figma UI Kit.

**Architecture:** Pure game logic stays in `src/lib/*` with Vitest tests. Rendering stays in `src/lib/three/courtyardScene.ts` (Three.js) and React components in `src/components/game/*`. The only new runtime piece is a small Cloudflare Worker in `worker/` that holds the Gemini key and serves `POST /api/quiz` on the same domain as the game.

**Tech Stack:** React 19, Vite 6, TypeScript 5.8, Tailwind 4, Three.js 0.188, Zustand 5, pdfjs-dist 6, Vitest 3, Cloudflare Workers (Wrangler), Blender (Blender Lab MCP), Figma MCP.

**Spec:** `docs/intent/steepy-hotel-polish-2026-12-25.md`

## Global Constraints

- Keep fonts as they are: Fredoka (display) + Nunito (body). Center the text in short toasts and dialogs only.
- The Gemini key lives only as a Worker secret (`GEMINI_API_KEY`). It never goes in `.env`, `VITE_*`, the repo, or the client bundle.
- The Worker accepts requests only from the game's own origin (plus `http://localhost:5173` in dev).
- Patience bar colors: ratio > 0.5 → `#6A9C78`, > 0.2 → `#F2B84B`, otherwise `#D96B52` (from the existing code).
- Review shift is 240 s (`REVIEW_SHIFT_DURATION_SEC`). A hotel stay lasts 60 s.
- A wrong quiz answer never blocks brewing. It multiplies the order's beans by `WRONG_ANSWER_TIP_MULTIPLIER = 0.6`.
- External assets: CC0 or CC-BY only, each credited in `.licenses/ASSETS.md` (name, author, license, URL, files).
- 3D look: rounded, beveled, toon-shaded, keeping the black outline pass (`src/lib/three/outlineShader.ts`).
- Verify every task with `npx vitest run` and `npx tsc -b`. UI tasks also need a browser check at `http://localhost:5173`.
- One commit per task.

## Review Focus

1. **No PDF and no notes:** the take-order flow must skip the question and go straight to brewing. No empty dialog, no crash. (Task 2.5 test `skips quiz when pool empty`.)
2. **Scanned or image-only PDF with no text layer:** text extraction returns `[]`, the shelf shows "No readable text in this PDF", and the count stays 0. (Task 2.1 test `returns empty pages for textless pdf`.)
3. **Worker down, offline, or 429/5xx:** the client falls back to offline questions within 8 s. (Task 2.3 test `falls back on fetch failure`.)
4. **E pressed with a guest and a station equally close:** pick the closest one. On an exact tie, the guest wins so taking orders stays fast. (Task 1.2 test `guest wins exact tie`.)
5. **Hotel full when a guest wants a room:** the guest leaves happy, and a hint pill says "Hotel full — build or tidy a room". No stuck guest in the lobby. (Task 3.2 test `no free room → no guest queued`.)

---

## Phase 0 — Safety baseline

### Task 0.1: Git baseline

**Files:**
- Create: `.gitignore` (`node_modules/`, `dist/`, `.wrangler/`, `.dev.vars`, `*.tsbuildinfo`, `.env*`)

- [ ] **Step 1:** Run `git init`, then `git add -A` and `git commit -m "chore: baseline before polish pass"`.
- [ ] **Step 2:** Run `npx vitest run`, then `npx tsc -b`, and record the baseline pass/fail counts in the commit notes. Existing failures are not this plan's job.

---

## Phase 1 — Bug fixes

### Task 1.1: Real 3D guest indicators

Replace the HTML speech bubbles (`Steep3DWorld.tsx` ~998–1100). They stay at `opacity: 0` and never show up.

**Files:**
- Create: `src/lib/three/guestIndicators.ts`, `src/lib/__tests__/guestIndicators.test.ts`
- Modify: `src/lib/three/courtyardScene.ts` (attach and update the indicators per visitor), `src/components/game/Steep3DWorld.tsx` (delete the bubble overlay and its `bubbleElMapRef` projection code)

**Interfaces:**
- Produces: `patienceColor(ratio: number): '#6A9C78' | '#F2B84B' | '#D96B52'`
- Produces: `type IndicatorState = { kind: 'order' } | { kind: 'drink'; base: string; ratio: number | null } | { kind: 'deliver' } | { kind: 'sleep' }`
- Produces: `class GuestIndicator { constructor(); object: THREE.Group; setState(s: IndicatorState): void; update(elapsedSec: number): void; dispose(): void }`, which renders as `THREE.Sprite`s with `CanvasTexture`. `ratio: null` means no bar (Relax Mode).
- Produces: `CourtyardSceneController.setGuestIndicator(visitorKey: string, s: IndicatorState | null): void`

- [ ] **Step 1:** Write the failing test `patienceColor` for the boundaries: `0.51 → #6A9C78`, `0.5 → #F2B84B`, `0.21 → #F2B84B`, `0.2 → #D96B52`, `0 → #D96B52`.
- [ ] **Step 2:** Run `npx vitest run guestIndicators` and confirm it FAILs.
- [ ] **Step 3:** Implement. The "?" is a yellow `#F6C453` disc with a `#3B261C` outline that bobs `0.08 * sin(t*3)`. The bar sits 0.25 above the icon, 0.9 × 0.12 world units, depth-tested off (`depthTest: false`, `renderOrder: 999`) so walls never hide it.
- [ ] **Step 4:** Run the test and confirm it PASSes. Then in the browser, start a Review shift and check that the "?" appears on a seated guest and changes to a drink icon plus a draining bar after Take Order.
- [ ] **Step 5:** Commit `feat: 3D guest order and patience indicators`.

### Task 1.2: E interacts with the nearest guest or station

**Files:**
- Create: `src/lib/interactTargets.ts`, `src/lib/__tests__/interactTargets.test.ts`
- Modify: `src/components/game/Steep3DWorld.tsx:302-309` (the E handler), and `courtyardScene.ts` (floating "E" key sprite)

**Interfaces:**
- Produces: `type InteractTarget = { kind: 'guest'; id: string; x: number; z: number } | { kind: 'station'; id: string; x: number; z: number } | { kind: 'hotel_desk'; id: 'front_desk'; x: number; z: number } | { kind: 'hotel_room'; id: string; x: number; z: number }`
- Produces: `pickInteractTarget(owl: { x: number; z: number }, targets: readonly InteractTarget[], radius = 1.6): InteractTarget | null`
- Produces: `CourtyardSceneController.setInteractPrompt(target: { x: number; y: number; z: number } | null): void`
- Consumes: the existing `p.onInteractStation(id)` and the `App.tsx` guest click handler (`handleClickGuest`)

- [ ] **Step 1:** Write the failing tests `returns null outside radius`, `picks closest`, and `guest wins exact tie`.
- [ ] **Step 2:** Run them and confirm they FAIL.
- [ ] **Step 3:** Implement. Every frame, compute the target and show the "E" sprite 1.9 above it. On E, dispatch by `kind` to the same handler that tap/click already uses. Add an `onInteractGuest(id)` prop to `Steep3DWorld`.
- [ ] **Step 4:** Run the tests and confirm they PASS. In the browser, walk to Clover, check the "E" shows above her, press E, and check that the take-order dialog opens.
- [ ] **Step 5:** Commit `feat: E interacts with nearest guest or station`.

### Task 1.3: Top-left order stack

**Files:**
- Create: `src/components/game/OrderStack.tsx`, `src/lib/orderStack.ts`, `src/lib/__tests__/orderStack.test.ts`
- Modify: `src/components/game/SteepHudOverlay.tsx` (replace the chip row at ~358, and move anything else out of the top-left corner, including the stray "PIP" label and the "Roasted Horchata for Clover" strip)

**Interfaces:**
- Produces: `visibleOrders<T>(items: readonly T[], max = 3): { shown: T[]; overflow: number }`

- [ ] **Step 1:** Write the failing tests: `0 items → shown [] overflow 0`, `5 items → 3 shown, overflow 2`.
- [ ] **Step 2:** Run them and confirm they FAIL.
- [ ] **Step 3:** Implement. Use a vertical flex column with `gap-1.5`, a fixed width of 220 px, and a top-left anchor. Each card shows the guest name, either "Take Order" or the drink name, and a mini patience bar using `patienceColor`. Show a "+N more" chip when overflowing.
- [ ] **Step 4:** In the browser, with 3+ guests, check that nothing overlaps in the top-left at 1280×720 and 1920×1080.
- [ ] **Step 5:** Commit `fix: stacked order list, no top-left overlap`.

### Task 1.4: Bottom dialog and top hint pill

**Files:**
- Create: `src/components/game/AcDialogBox.tsx`, `src/components/game/HintPill.tsx`
- Modify: `src/components/game/GuestQuizModal.tsx` (render inside `AcDialogBox` at the bottom, with no centered backdrop), and `App.tsx`/`SteepHudOverlay.tsx` wherever `owlToast` renders

**Interfaces:**
- Produces: `AcDialogBox({ speaker: string; tagColor: 'orange' | 'pink' | 'subtleOrange' | 'offWhite'; children; onContinue?: () => void })`. This is the first version; Task 4.3 restyles it from Figma node `630:22537`.
- Produces: `HintPill({ message: string | null; onDone: () => void; durationMs = 4000 })`

- [ ] **Step 1:** Build `AcDialogBox`. Pin it with `fixed bottom-6 left-1/2 -translate-x-1/2`, `w-[min(860px,92vw)]`, and a cream rounded "blob" body. The name tag sits top-left, rotated −4°. Add a continue arrow when `onContinue` is set. Leave the world visible, with no dim overlay.
- [ ] **Step 2:** Build `HintPill`. Place it directly under the hotel bar (`top-[72px]`), centered with centered text, `max-w-[520px]`. It fades in and out and calls `onDone` after `durationMs`.
- [ ] **Step 3:** In the browser, check that Take Order shows the bottom dialog with the guest's name tag, and that the hint pill shows under the hotel bar and disappears after 4 s.
- [ ] **Step 4:** Commit `feat: bottom AC dialog and top hint pill`.

### Task 1.5: Brew modal white oblong

**Files:**
- Modify: `src/components/game/LiveCupPreview.tsx` (~116 table-shadow ellipse, ~516 saucer) and/or `TactileBrewModal.tsx:517-530` (countertop)

- [ ] **Step 1:** In the browser, open the brew modal and use DevTools to identify which element draws the white oblong.
- [ ] **Step 2:** Fix it at the source. If it's the shadow, use `fill="#3B261C" opacity 0.18`. If it's the saucer, use the cream `#FFF8E7` with a `#3B261C` stroke so it reads as a saucer. Otherwise remove the element.
- [ ] **Step 3:** Take before/after screenshots, then commit `fix: brew counter cup stage oblong`.

### Task 1.6: Jumping pillow and overlapping built-in models

**Files:**
- Modify: `src/lib/three/courtyardScene.ts:2278-2304` (bed + pillow), `:2425` (second bed), `:2899-2901` (pillow animation), plus any coplanar meshes the audit finds
- Create: `src/lib/three/overlapAudit.ts`, `src/lib/__tests__/overlapAudit.test.ts`

**Interfaces:**
- Produces: `findOverlaps(items: readonly { id: string; box: THREE.Box3 }[], tolerance = 0.01): [string, string][]`

- [ ] **Step 1:** Write the failing tests `findOverlaps`: two boxes overlapping by 0.1 → one pair; touching faces → none.
- [ ] **Step 2:** Implement it. Add a dev-only call (`import.meta.env.DEV`) after the scene is built that logs the overlapping pairs among furniture and props (ignoring floors/walls).
- [ ] **Step 3:** Pillow: animate only rooms where `needsFluff` is true, and replace the hop with a squash (`scale.y = 1 - 0.08*|sin(t*3)|`, position fixed). Remove z-fighting by offsetting the quilt/pillow by at least 0.01 from the bed top, or by using `polygonOffset` on decals.
- [ ] **Step 4:** Move or resize each pair the audit logged until the log is empty. Check it in the browser.
- [ ] **Step 5:** Commit `fix: pillow jitter and overlapping scene props`.

### Task 1.7: No-overlap decor placement

Build mode uses fixed **anchor slots** (`ANCHOR_SLOTS` in `src/lib/decorCatalog.ts`), not free placement. Grid snapping is already implicit, so the fix is footprint-aware validation.

**Files:**
- Modify: `src/lib/decorCatalog.ts` (add `footprint: { w: number; d: number }` to every `DecorItem`), `src/components/game/DecorShopBuildBar.tsx` (red ghost preview + disabled confirm)
- Test: `src/lib/__tests__/decorPlacement.test.ts`

**Interfaces:**
- Produces: `canPlaceDecor(decorId: DecorItemId, anchorId: AnchorSlotId, placed: Record<AnchorSlotId, DecorItemId | null>): { ok: true } | { ok: false; reason: 'occupied' | 'overlaps'; withAnchorId?: AnchorSlotId }`

- [ ] **Step 1:** Write the failing tests: `occupied anchor → occupied`, `neighbor footprint intersects → overlaps`, `far anchors → ok`.
- [ ] **Step 2:** Implement with axis-aligned footprint rectangles centered on the anchor positions.
- [ ] **Step 3:** In the UI, an invalid hover shows a red-tinted ghost and a disabled "Place" button with the reason.
- [ ] **Step 4:** Commit `feat: block overlapping decor placement`.

---

## Phase 2 — PDF quiz in Review Mode

### Task 2.1: PDF text extraction

**Files:**
- Create: `src/lib/pdfText.ts`, `src/lib/__tests__/pdfText.test.ts`
- Modify: `src/types/quiz.ts` (`sourceKind: 'note' | 'schedule' | 'pdf'`, and add an optional `sourcePage?: number`)

**Interfaces:**
- Produces: `type PdfPageText = { page: number; text: string }`
- Produces: `extractPdfText(data: ArrayBuffer, maxPages = 60): Promise<PdfPageText[]>`, using `pdfjs.getDocument(...).getPage(n).getTextContent()`. It joins the items, collapses whitespace, and drops pages with fewer than 40 characters.

- [ ] **Step 1:** Write the tests `extracts text from sample pdf` (using `src/lib/samplePdf.ts`) and `returns empty pages for textless pdf`.
- [ ] **Step 2:** Implement, then run `npx vitest run pdfText` and confirm it PASSes.
- [ ] **Step 3:** Commit `feat: extract text from PDF modules`.

### Task 2.2: Offline question generator

**Files:**
- Create: `src/lib/pdfQuizOffline.ts`, `src/lib/__tests__/pdfQuizOffline.test.ts`

**Interfaces:**
- Produces: `generateOfflineQuestions(pages: readonly PdfPageText[], moduleName: string, max = 20): NoteQuizQuestion[]`
- Algorithm: split into sentences of 40–220 characters.
  - **Definitions:** match `/^(.{2,60}?)\s+(is|are|refers to|means|defines)\s+(.{10,})$/i`. These become `multiple_choice` "What is {term}?" items. The answer is the definition, truncated to 120 characters. The 3 distractors are definitions of other terms in the same module.
  - **Cloze:** for sentences without a definition, blank the longest non-stop-word token of 5 or more characters (reuse `STOP_WORDS` by exporting it from `noteQuizEngine.ts`). These become `fill_blank` items.
  - Every question gets `sourceKind: 'pdf'`, `sourceTitle: moduleName`, `sourceExcerpt: sentence`, and `sourcePage`.
  - Use deterministic ids: `pdf-${moduleName}-${page}-${index}`.

- [ ] **Step 1:** Write the tests: `"A div is a block-level container element."` produces an MC question "What is A div?" (normalize to "div") with 4 unique choices that include the answer; there are no duplicate ids; and `max` is respected.
- [ ] **Step 2:** Implement, run the tests, and confirm they PASS.
- [ ] **Step 3:** Commit `feat: offline PDF question generator`.

### Task 2.3: Gemini quiz Worker and client

**Files:**
- Create: `worker/gemini-quiz/src/index.ts`, `worker/gemini-quiz/wrangler.jsonc`, `worker/gemini-quiz/test/index.test.ts`, `src/lib/quizClient.ts`, `src/lib/__tests__/quizClient.test.ts`
- Before coding, read: the `workers-best-practices` and `wrangler` skills, and the `gemini-api-dev` skill (it picks the current Flash model id and the structured-output syntax; do not hardcode one from memory)

**Interfaces:**
- Worker: `POST /api/quiz` with body `{ moduleName: string; text: string; count: number }`. `text` is capped at 30 000 characters and `count` at 1–15.
  - It returns `200 { questions: NoteQuizQuestion[] }` where each question is `multiple_choice` with 4 choices and includes `sourceExcerpt`.
  - Errors: wrong `Origin` → `403`; bad body → `400`; upstream failure → `502`.
  - It uses a Gemini JSON-schema response. The key comes from `env.GEMINI_API_KEY`, and allowed origins come from the `ALLOWED_ORIGINS` var.
- Client: `fetchAiQuestions(moduleName: string, pages: PdfPageText[], count = 10): Promise<NoteQuizQuestion[] | null>` calls the same-origin `/api/quiz` with an 8 s `AbortController` timeout, returns `null` on any failure, and tags each result with `sourceKind: 'pdf'`.
- Client: `buildModuleQuestions(moduleName, pages): Promise<NoteQuizQuestion[]>` tries AI first and falls back to `generateOfflineQuestions`.

- [ ] **Step 1:** Write the Worker tests (`vitest` + `@cloudflare/vitest-pool-workers`, or a plain fetch handler unit test with a mocked `fetch`): `403 on foreign origin`, `400 on empty text`, `maps gemini JSON to questions`.
- [ ] **Step 2:** Write the client tests: `falls back on fetch failure`, `falls back on timeout`, `returns AI questions when ok`.
- [ ] **Step 3:** Implement both, then run them and confirm they PASS.
- [ ] **Step 4:** Add a Vite dev proxy (`vite.config.ts`, `server.proxy['/api'] → http://127.0.0.1:8787`). Document running `npx wrangler secret put GEMINI_API_KEY` and `.dev.vars` (gitignored) for local runs.
- [ ] **Step 5:** Commit `feat: Gemini quiz worker with offline fallback`.

### Task 2.4: Module question bank and spaced review

**Files:**
- Create: `src/lib/reviewScheduler.ts`, `src/lib/__tests__/reviewScheduler.test.ts`
- Modify: `src/store/useSteepStore.ts` (persist `moduleQuestions: Record<string, NoteQuizQuestion[]>` and `quizStats: Record<string, QuizStat>`, and add the actions `generateModuleQuestions(moduleId)` and `recordQuizAnswer(qid, correct)`), `src/lib/noteQuizEngine.ts` (`pickRandomQuizQuestion` also draws from module questions and uses the weighting)

**Interfaces:**
- Produces: `type QuizStat = { box: 1 | 2 | 3; seen: number; wrong: number }`
- Produces: `recordAnswer(stats: Record<string, QuizStat>, qid: string, correct: boolean): Record<string, QuizStat>`. A correct answer moves the question up one box (max 3); a wrong answer sends it back to box 1.
- Produces: `questionWeight(stat: QuizStat | undefined): number`. Unseen is 3, box 1 is 4, box 2 is 2, box 3 is 1.
- Changes: `pickRandomQuizQuestion(notes, orders, rng, recentIds, moduleQuestions?: NoteQuizQuestion[], stats?: Record<string, QuizStat>)`

- [ ] **Step 1:** Write the tests for the box transitions and the weights, plus `weighted pick favors box 1` (seeded rng, 1 000 draws, box-1 share > box-3 share × 3).
- [ ] **Step 2:** Implement, then trigger `generateModuleQuestions` automatically after upload (and for existing modules on first open of the shelf). Run the tests and confirm they PASS.
- [ ] **Step 3:** In the browser, check that after uploading `IT211_Reviewer_HTML_CSS.pdf` the "Quiz Questions Ready" count is above 0.
- [ ] **Step 4:** Commit `feat: PDF question bank with spaced repetition`.

### Task 2.5: Take order → question → brew

**Files:**
- Modify: `src/App.tsx:389-413` (remove the `Math.random() < 0.65` gate, so Review Mode always asks when the pool is non-empty), `GuestQuizModal.tsx` (wrong-answer view shows the correct answer, `sourceExcerpt`, `sourceTitle` and page, plus a "Start Brewing" button), `src/lib/cafeFlow.ts` (an `orderQuizResult: 'correct' | 'wrong' | 'skipped'` on the guest, and `computeGuestBeans` applies `WRONG_ANSWER_TIP_MULTIPLIER = 0.6` when the result is `'wrong'`)
- Test: `src/lib/__tests__/cafeFlow.test.ts`

- [ ] **Step 1:** Write the failing tests: `wrong answer pays 60%`, `correct pays 100%`, `skips quiz when pool empty` (`takeGuestOrder` with `'skipped'` → normal beans).
- [ ] **Step 2:** Implement, run the tests, and confirm they PASS.
- [ ] **Step 3:** In the browser, play a full Review order: question in the dialog → answer wrong → see the source line → brew → deliver → lower tip.
- [ ] **Step 4:** Commit `feat: review-mode order quiz before brewing`.

### Task 2.6: Practice tab and Calm & Sleep cleanup

**Files:**
- Create: `src/components/game/PracticePanel.tsx`
- Modify: `src/components/game/NotesShelfModal.tsx` (a 4th tab, "Practice", and the Calm & Sleep guide layout)

- [ ] **Step 1:** `PracticePanel` has two modes:
  - **Flashcards:** click to flip, with "Got it" / "Again" buttons that call `recordQuizAnswer`.
  - **Quiz:** 10 weighted questions; the score screen lists the misses with their source excerpts.
  - Module filter dropdown with an "All" option.
- [ ] **Step 2:** For each Calm & Sleep guide, render up to 3 bullet tips and put the existing evidence text inside `<details><summary>Why (evidence)</summary>…</details>`.
- [ ] **Step 3:** Check it in the browser, then commit `feat: practice tab and compact calm guides`.

---

## Phase 3 — Hotel rentals

### Task 3.1: Diagnose why rentals aren't visible

The engine already exists: `sendCafeGuestToHotel` (`hotelEngine.ts:580`) runs after delivery when `wantsHotelStay` (`cafeFlow.ts:523`), the guest phases include the elevator, and `courtyardScene.syncHotelCharacters` renders them.

- [ ] **Step 1:** Use superpowers:systematic-debugging. Play until 2 deliveries, then log `hotel.guests` and `hotel.rooms` (occupant, `needsFluff`) from the store, and check whether the meshes exist in `hotelGuestMeshes`.
- [ ] **Step 2:** Write down the root cause in the commit message before fixing. Likely suspects: no clean room, the guest is hidden behind the camera view, or rooms get rebuilt every sync. Add a regression test in `hotelEngine.test.ts` for whatever engine-side cause you find.

### Task 3.2: Check-in at the front desk, 60 s stay, tidy quiz

**Files:**
- Modify: `src/types/hotel.ts` (add `'awaiting_checkin'` before `'lobby_wait'`), `src/lib/hotelEngine.ts` (`sendCafeGuestToHotel` queues a guest at `awaiting_checkin` only if a clean room exists; add `checkInHotelGuest(hotel, guestId)`; set `stayDurationSec = 60` for all room types; check-out pays the room's beans and sets `needsFluff`), `courtyardScene.ts` (guest waits at the front desk with the "?" indicator, and the `sleep` indicator shows "Zzz" while staying), `App.tsx` (`handleClickHotelRoom` 'fluff' asks a quiz question first; a correct or wrong answer still tidies, but a wrong one pays ×0.6)
- Test: `src/lib/__tests__/hotelEngine.test.ts`

**Interfaces:**
- Produces: `checkInHotelGuest(hotel: HotelState, guestId: string): { ok: boolean; hotel: HotelState }`
- Consumes: the `hotel_desk` and `hotel_room` targets from Task 1.2, and `AcDialogBox` from Task 1.4

- [ ] **Step 1:** Write the failing tests: `queued guest waits at awaiting_checkin`, `checkIn moves to lobby_wait`, `stay lasts 60s then checks out with beans and needsFluff`, `no free room → no guest queued`.
- [ ] **Step 2:** Implement, run the tests, and confirm they PASS.
- [ ] **Step 3:** In the browser, play through: deliver → guest walks to the desk → press E → ride the lift → Zzz → checkout beans → E on the room → quiz → tidy.
- [ ] **Step 4:** Commit `feat: hotel check-in, stays, and tidy quiz`.

---

## Phase 4 — Visual upgrade

### Task 4.1: Blender asset pass

**Files:**
- Create: `public/models/hotel_*.glb`, `public/models/prop_*.glb`, `public/models/nature_*.glb`, `.licenses/ASSETS.md`, `scripts/blender/README.md` (export settings)
- Modify: `src/lib/three/courtyardScene.ts`, replacing the procedural meshes with `loadStyledGlb` and keeping `createFallbackModel` as the fallback

- [ ] **Step 1:** Rules: real-world meters, origin at the bottom center, +Y up on export, glTF binary, max 4 000 triangles per prop / 12 000 for the hotel shell, a bevel modifier (width 0.02–0.04, 2 segments) applied, smooth shading with auto-smooth 40°, flat palette materials (no image textures unless needed), and the outline pass kept on.
- [ ] **Step 2:** Asset order: hotel shell + lift → bed (with a separate pillow object named `Pillow`) → bookshelf → desk → table + stools → front desk → trees (puffy, 3 variants) → rocks (2 variants). Characters go last and only if time allows.
- [ ] **Step 3:** For each asset, render a thumbnail through the Blender MCP and visually check it, export it, swap it in, check it in the browser, then rerun the overlap audit from Task 1.6.
- [ ] **Step 4:** Commit per asset group: `art: blender hotel + furniture`, then `art: blender nature`.

### Task 4.2: Figma asset pull

**Files:**
- Create: `public/ui/figma/*` (PNG/SVG exports), `src/components/game/figmaTokens.ts` (colors, radii, shadows from the kit)

- [ ] **Step 1:** Read the `figma-design-to-code` skill. Call `get_design_context` on these nodes (file `FvuOOjZPRPODblupXDVQ0Y`): Phone `7:56`, Spritesheet `724:22387`, Shopping `87:1151` + `441:7116`, Dialog `3:121` (use `630:22537` with the name tag, `453:6164` for the continue arrow, and `453:6184/6182/6183/6181` for the tags), Inventory `215:3917`.
- [ ] **Step 2:** Export the needed assets with `download_assets` into `public/ui/figma/`, and record the kit's license and attribution in `.licenses/ASSETS.md`.
- [ ] **Step 3:** Commit `art: import AC UI kit assets`.

### Task 4.3: Apply the Figma kit to the UI

**Files:**
- Modify: `AcDialogBox.tsx` + `HintPill.tsx` (Dialog), `OwlPhoneDrawer.tsx` (Phone), `DecorShopBuildBar.tsx` (Shopping), `TactileBrewModal.tsx` ingredient grid (Inventory), and replace the `lucide-react` icons in the HUD with spritesheet icons through `UiAssetImg.tsx`

- [ ] **Step 1:** One component per step. Match the layout, spacing and colors from `get_design_context`, keeping Fredoka + Nunito. After each, compare against `get_screenshot` of the node.
- [ ] **Step 2:** Commit per component: `ui: figma dialog`, `ui: figma phone`, `ui: figma shop`, `ui: figma inventory`, `ui: figma icons`.

### Task 4.4: Final verification

- [ ] **Step 1:** Run `npx vitest run`, then `npm run build`. Both must pass.
- [ ] **Step 2:** In the browser, play a full 4:00 Review shift at 1920×1080 and 390×844 (mobile). Check: no HUD overlap, indicators visible, E works, the quiz uses PDF questions, a hotel guest completes a stay, and there are no console errors.
- [ ] **Step 3:** Run a whole-branch review (superpowers:requesting-code-review), then fix what it finds and commit.
