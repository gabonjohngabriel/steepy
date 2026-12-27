# Third-Party 3D Assets

This file tracks user-provided third-party 3D asset packs imported and optimized for **Steepy Hotel** via [`scripts/blender/optimize_room_packs.py`](../scripts/blender/optimize_room_packs.py).

> **Note for Public Release:** Exact Sketchfab URLs, creator names, and license terms (e.g. CC BY 4.0 / CC0) were not embedded inside the downloaded source GLBs. Please fill in the author, source URL, and license for each pack below before publishing publicly.

---

## 1. Bathtub (`bathtub.glb`)

- **Local Source File:** `c:\Users\Gab\Downloads\bathtub.glb` (17.63 MB / 18,483,480 B, 1 mesh `SM_Bathtub`, 8,639 tris, 3 PBR textures removed)
- **Author / Source URL / License:** _[To be filled in by user before public release — Sketchfab]_
- **Optimized Output:** `public/models/room_bathtub.glb` (70.6 KB / 72,320 B, 2,256 tris, `1.35 × 0.62 × 0.78 m`)
- **Modifications:** Stripped all image textures/UVs, assigned flat cozy Principled BSDF materials (cream ceramic, warm brass faucet/drain, warm oak feet trim), decimated to `<= 2,500` tris, normalized scale and bottom-center origin facing `+Z` (glTF Y-up).

## 2. Bookshelves (`bookshelves.glb`)

- **Local Source File:** `c:\Users\Gab\Downloads\bookshelves.glb` (49.1 KB / 50,320 B, 3 meshes, 655 tris, 0 images)
- **Author / Source URL / License:** _[To be filled in by user before public release — Sketchfab]_
- **Optimized Output:** `public/models/room_bookshelf_tall.glb` (29.4 KB / 30,144 B, 496 tris, `0.85 × 1.65 × 0.38 m`)
- **Modifications:** Extracted `BookShelf_Drawers` body + knobs, stripped UVs, assigned flat warm oak + walnut/espresso trim + warm brass knob materials, normalized scale and bottom-center origin facing `+Z`.

## 3. Tiny Living Pack (`tinylivingpack.glb`)

- **Local Source File:** `c:\Users\Gab\Downloads\tinylivingpack.glb` (5.69 MB / 5,968,840 B, 47 meshes, 16,142 tris, 34 images removed)
- **Author / Source URL / License:** _[To be filled in by user before public release — Sketchfab]_
- **Optimized Outputs:**
  - `public/models/room_living_sofa_table.glb` (56.5 KB / 57,836 B, 1,775 tris, `1.43 × 0.71 × 1.25 m`) — `TinyLiving_LovelyLoveseat_12` + `TinyLiving_SirCumferenceCoffeeTable_11` + `TinyLiving_BotanicalBookends_5`
  - `public/models/room_living_media_shelf.glb` (60.5 KB / 61,976 B, 1,077 tris, `1.41 × 1.52 × 0.38 m`) — `TinyLiving_MediaMarathoner_8` (+ TV screen) + `TinyLiving_PowerTowerBookcase_47` (+ cabinet door)
- **Modifications:** Extracted cozy lounge and media vignettes, stripped all image textures/UVs, assigned flat cozy Principled BSDF materials (sage cushion, warm oak, warm cream, terracotta, leaf green, slate screen, brass), normalized scale and bottom-center origin facing `+Z`.

## 4. PS1/PS2 Kitchen Props Assets Free (`ps1ps2_kitchen_props_assets_free.glb`)

- **Local Source File:** `c:\Users\Gab\Downloads\ps1ps2_kitchen_props_assets_free.glb` (1.51 MB / 1,586,632 B, 47 meshes, 3,419 tris, 1 atlas image removed)
- **Author / Source URL / License:** _[To be filled in by user before public release — Sketchfab]_
- **Optimized Output:** `public/models/room_kitchenette_counter.glb` (73.1 KB / 74,832 B, 1,256 tris, `1.66 × 1.52 × 0.63 m`)
- **Modifications:** Extracted `Kitchen Cabinet 3` + doors + `Wall Shelf ` + countertop props (`Plates 1`, `Plates 2`, `Glass`, `Salt`, `Pepper`) + `Fridge` + doors, added subtle retro brass fridge handles and divider seam, arranged compactly facing `+Z`, stripped atlas texture/UVs, assigned flat cafe palette materials (honey oak, cream ceramic countertop, sage/mint fridge, brass handles, walnut trim), normalized scale and bottom-center origin.
