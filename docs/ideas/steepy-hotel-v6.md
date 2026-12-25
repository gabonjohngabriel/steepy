# Steepy v6 — Botanical Tea-House Boutique Hotel & Illustrated AC/CR/OC UI

## Problem Statement
How might we eliminate the 3D cottage-vs-tower overlap, top-HUD/badge collisions, and flat hardcoded CSS UI boxes so **Steepy** feels like a genuinely original, hand-crafted **3D Boutique Hotel** (inspired by *Hotel Adriano*, *Animal Crossing*, *Cookie Run*, and *Overcooked*) that actively supports student mental health, strict Note/Schedule active recall, and healthy sleep boundaries?

## Recommended Direction
Replace `apothecary_cottage.glb` entirely with one unified, original **Oat-Limestone & Dusty Terracotta 3D Boutique Cutaway Hotel** (sage ivy, warm brass lanterns, cupola roof always resting atop the highest unlocked floor). Move all buildable Hotel rooms cleanly onto **Floors 2–6** (Floor 2 unlocked from start with 2 Starter Rest Rooms + Room Lv.1–3 upgrades) so **Floor 1** is purely an **Indoor Hotel Lobby/Brew Bar + 1 Indoor Lounge Table + 2 Outdoor Garden Patio Tables** with zero overlapping `Fluff +4` badges. Upgrade all 5 Animal Crossing Figma UI Kit surfaces (`Phone`, `Dialog`, `Shopping`, `Inventory`, `Spritesheet`) plus Overcooked Receipt & Nook Miles Sky-Hill with sequentially generated **Gemini Nano Banana** illustrated PNGs in `public/ui/`.

## Key Assumptions to Validate
- [ ] Removing `apothecary_cottage.glb` and moving starter rooms to Floor 2 eliminates 100% of roof/badge overlaps.
- [ ] Sequential Nano Banana generation (1–2 calls at a time) avoids HTTP 503 capacity bursts and produces cohesive painted PNGs.
- [ ] Non-wrapping 3-zone Top HUD + Tower-only `Fluff/+Build` badges prevent any pill collisions at 1280×800.

## MVP Scope
- **3D Hotel:** Modular toon-outlined Oat-Limestone + Terracotta Boutique Hotel, Floor 1 Indoor Lobby/Brew Bar + 1 Indoor & 2 Outdoor Tables, Floors 2–6 Cutaway Rooms + Lv.1–3 Room Inspector + Distinct 3D Helper props, `Day` ⇄ `Night` lighting (renamed from `Pasko`).
- **UI/UX:** 2-page SteepyPhone, bottom-anchored organic AC cloud dialogues w/ typewriter & paw pointer, dark-espresso AC Shop Cabinet, AC Inventory/DIY parchment grids, viewport-fitted 2-col Brew Counter w/ full scrollable Inline Study Note, organic scalloped Nook Miles stamp medallions, and 5-folder editable `public/ui/` Nano Banana PNG pack.

## Not Doing (and Why)
- Literally copying `HotelAdriano.fbx` or its ocean island — Steepy keeps its own unique woodland botanical hotel identity.
- Backend servers, cloud LLM quizzes, Gacha, or punitive mechanics — stays 100% offline, private, and faithful to `PMID 30552080`.
