# Spec: Live 2.5D Cozy Three.js Apothecary Courtyard (`SPEC-25d-world`)

> **Grounded In:**
> - Live reverse-engineering of `https://aaffffffffff123-lang.github.io/not-on-my-bridge/` (all-procedural zero-`.glb` Three.js pipeline, capped DPR, soft directional shadows, 3D ground target ring, `@media (pointer: coarse)` adaptive virtual joystick, and hybrid DOM overlays).
> - Official Three.js documentation (`source-driven-development`):
>   - `THREE.MeshToonMaterial` & `gradientMap`: https://threejs.org/docs/#api/en/materials/MeshToonMaterial
>   - `THREE.EdgesGeometry`: https://threejs.org/docs/#api/en/geometries/EdgesGeometry
>   - `THREE.WebGLRenderer.setPixelRatio`: https://threejs.org/docs/#api/en/renderers/WebGLRenderer.setPixelRatio
>   - Resource Disposal (`geometry.dispose()`, `material.dispose()`, `texture.dispose()`, `renderer.dispose()`): https://threejs.org/docs/#manual/en/introduction/How-to-dispose-of-objects

---

## 1. Objective & Problem Statement

**Problem:** While the locked 16:9 sketchbook Game HUD, Clipboard Ledger, 2-Page Recipe Book, and Crisp e-Consulta Doctor Report work cleanly, the central room is still a static 2D illustration. Players cannot physically walk around their apothecary or feel the living, tactile charm of a cozy 3D/2.5D game.

**Solution:** Upgrade the central `1280×720` game world into a **live, ultra-optimized 2.5D Three.js Cozy Apothecary Courtyard & Tea Stall** featuring:
- **Bright vibrant cozy 3D palette** (lush meadow, warm wood Tea Stall, stepping-stone path, cream stone wall) paired with **hand-drawn black-ink sketch murals** right on the garden stone wall and crisp ink accents + our existing hand-inked sketchbook Game HUD.
- **Tilted 3/4 cozy diorama camera** with gentle follow (smooth ambient pan on Title Screen; settles cleanly into playable camera on `PLAY`).
- **Playable 3D Woodland Owl Herbalist** moving with `WASD` / Arrow keys + `E` to interact (and auto-shown compact hand-inked virtual thumbstick + contextual `E` button on touchscreens), with bouncy waddle animation, obstacle collisions, and automatic keyboard lock whenever a modal/input is open.
- **5 Walkable Physical Stations** with pulsing 3D ground rings, DOM-projected `[E] <Action>` badges, and direct click/tap shortcuts:
  1. **Tea Stall & Woodland Visitor** → `[E] Brew Tea & Log Health` (2-Page Recipe Book)
  2. **e-Consulta Clinic Mailbox** → `[E] 7-Day e-Consulta Report` (Crisp White Doctor Report)
  3. **Apothecary Ledger Desk** → `[E] 7-Day Weekly Ledger` (Weekly Clipboard)
  4. **Raised Herb Garden** → `[E] Customize Health Shelf` (6 Health Trackers; visibly blooms more 3D sprouts/flowers across Days 1–7!)
  5. **Decor Stand** → `[E] Decor Shop` (spawns real 3D meshes for all 5 Shop items: Capiz Parol, Golden Fairy Lights, Hanging Dried Herbs, Heirloom Teapot, Holiday Poinsettia)
- **Dynamic Daylight ↔ Holiday / Pasko 2026 Lighting:** Toggling Pasko Mode shifts the 3D world from sunny meadow daylight into cozy golden-twilight evening with glowing 3D Parol, twinkling overhead fairy lights, and gentle drifting golden motes.

---

## 2. User Stories

1. As a player on desktop, I want to walk my 3D Woodland Owl Herbalist around the courtyard using `WASD` or Arrow keys so the health tracker feels like a real cozy game.
2. As a player approaching any of the 5 courtyard stations, I want to see a pulsing 3D ground ring and a crisp `[E] <Action>` badge so I immediately know what pressing `E` will open.
3. As a mouse or touch user, I want to click or tap directly on any 3D station as a shortcut without having to walk over first.
4. As a player on a mobile touchscreen, I want a compact hand-inked virtual thumbstick and contextual `[E]` button to appear automatically so I can explore comfortably with one thumb.
5. As a player typing a note in the Recipe Book or Profile modal, I want `WASD` and `E` world controls to pause automatically so my Owl does not move in the background.
6. As a player buying decor in the Shop, I want real 3D meshes (Capiz Parol, Fairy Lights, Dried Herbs, Steaming Teapot, Poinsettia) to appear immediately in my courtyard.
7. As a player logging daily health check-ins across 7 days, I want my 3D Raised Herb Garden to visibly sprout and bloom more herbs/flowers for each stamped day (`1/7` → `7/7`).
8. As a hackathon judge toggling **Pasko Mode**, I want the 3D sky, lighting, Parol lantern, fairy lights, and drifting motes to transform live on screen.
9. As a user on a low-end phone or restricted browser without WebGL, I want capped pixel ratio, zero external `.glb` downloads, paused rendering in hidden tabs/Doctor Report, and automatic fallback to the 2D ink-sketch canvas so the app never lags or crashes.

---

## 3. Tech Stack & Commands

- **Stack (detected from `package.json`):** React 19, TypeScript 5.8, Vite 6.4, Tailwind CSS 4.1, Zustand 5, Vitest 3.2.
- **New Dependency (Ask-First confirmed by user):** `three` + `@types/three` (zero extra heavy React-Three wrappers needed — pure imperative Three.js in a focused canvas module keeps bundle lean, gives exact `.dispose()` control, and mirrors `not-on-my-bridge`'s lightweight architecture).
- **Commands:**
  - Dev: `npm run dev`
  - Unit Tests: `npm run test -- --run`
  - Type Check: `npx tsc --noEmit`
  - Production Build: `npm run build`

---

## 4. Architecture & Testing Seams

- **Pure Simulation Seam (`src/lib/world25d.ts`):** Pure TypeScript module (zero DOM/WebGL imports) owning:
  - Courtyard bounds & 2D AABB obstacle definitions (fences, Tea Stall, stone wall, garden beds, ledger desk, decor stand, mailbox)
  - `stepPlayerMovement(pos, inputVec, dtSec)` — normalized movement, obstacle collision resolution, facing angle interpolation
  - `findNearestStation(pos)` — returns nearest interactable station within proximity radius (`null` if none)
  - `computeGardenBloomStage(activeDaysCount)` — maps `0..7` stamped days to blooming herb plot counts
- **Procedural Texture & Mesh Builders (`src/lib/three/sketchTextures.ts`, `src/lib/three/courtyardMeshes.ts`):**
  - 100% procedural HTML5 2D `<canvas>` textures (meadow grass, stepping stones, warm wood planks, cream stone wall with **hand-drawn black-ink Owl & teacup sketch murals**, 3-step toon gradient map).
  - Procedural low-poly 3D builders for Owl Herbalist, Hedgehog/Fox/Rabbit visitors, Tea Stall, Stone Wall, Raised Herb Garden, e-Consulta Mailbox, Ledger Desk, Decor Stand, and all 5 unlockable 3D decor props.
- **Live 2.5D Renderer Component (`src/components/game/Apothecary3DWorld.tsx`):**
  - Mounts inside `GameViewportStage` (`1280×720`), caps `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`, handles `WASD`/Arrows/`E` + raycast click shortcuts + screen-space projection for the floating `[E]` badge + automatic pause when `document.hidden` or `isPaused` + strict `.dispose()` cleanup + automatic fallback to 2D `ApothecaryGameCanvas` if WebGL context creation fails.
- **Mobile Touch Controls (`src/components/game/TouchControlsOverlay.tsx`):**
  - Auto-shown on coarse-pointer touchscreens (`(pointer: coarse)`): compact hand-inked virtual thumbstick (bottom-left) + contextual `[E]` Interact button when near a station.

---

## 5. Testing Strategy

- **Unit Tests (`src/lib/__tests__/world25d.test.ts`):** Test pure external behavior of `stepPlayerMovement` (diagonal normalization, boundary clamping, obstacle collision slide), `findNearestStation` (proximity detection & priority), and `computeGardenBloomStage` (`0..7` days), alongside all existing 8 tests (`clinical`, `ocr`, `store`).
- **Build & Type Checks:** `npx tsc --noEmit` and `npm run build` must pass with 0 errors.
- **Live Browser Verification:** Verify desktop (`1440×900`) and mobile landscape (`844×390`) — confirm WebGL canvas renders live 3D courtyard, `WASD` moves Owl, `[E]` prompt appears near Tea Stall & opens Recipe Book, Pasko Mode shifts 3D lighting, 7-Day Demo blooms Herb Garden & places 3D decor, and Doctor Report still works cleanly with 0 console errors.

---

## 6. Boundaries

- **Always:** Preserve all clinical logic (`clinical.ts`), offline OCR (`ocr.ts`), Zustand store schema, crisp white `DoctorReportView.tsx`, and strict GPU `.dispose()` cleanup.
- **Ask First:** Adding any external 3D `.glb` assets, heavy post-processing shaders, or changing clinical/report behavior.
- **Never:** Block devices without WebGL (must fall back to 2D sketch canvas), let keyboard movement fire while typing inside modals, or introduce scrolling on the 16:9 game stage.

---

## 7. Success Criteria

- [ ] `three` + `@types/three` installed; zero external `.glb`/`.png` 3D network fetches.
- [ ] Live 2.5D Three.js Apothecary Courtyard renders behind Title Screen and in active gameplay with vibrant cozy 3D palette + black-ink sketch wall murals.
- [ ] `WASD` / Arrow keys smoothly walk the 3D Owl Herbalist with waddle animation and obstacle collisions; `E` interacts with all 5 stations; clicking any station also works.
- [ ] Pulsing 3D ground ring + floating DOM `[E] <Action>` badge appear when near any station.
- [ ] Pasko Mode dynamically switches 3D lighting (sunny daylight ↔ golden-twilight evening + glowing 3D Parol, fairy lights & drifting motes).
- [ ] Equipped Shop decor spawns real 3D meshes and Herb Garden visibly blooms across Days 1–7.
- [ ] Mobile touchscreens auto-show the compact hand-inked virtual thumbstick + `[E]` button.
- [ ] All unit tests (existing 8 + new `world25d` tests), `npx tsc --noEmit`, `npm run build`, and live browser checks pass with 0 errors.
