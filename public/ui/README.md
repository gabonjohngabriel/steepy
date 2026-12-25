# Steep & Pause — Editable UI PNG Asset Pack (`public/ui/`)

Every visual chrome element in the **Roasted Cream & Latte-Craft** UI lives here as an editable transparent (or full-bleed backdrop) PNG. Replace any file in place with the same filename to reskin the game instantly — no code changes required.

| File | Dimensions | Source | Used In |
| --- | --- | --- | --- |
| `public/ui/hud/beans-bar.png` | `1028x328` | Gemini Nano Banana (chroma-keyed) | `SteepHudOverlay.tsx`, `UiPrimitives.tsx` (`CrCurrencyPill`) |
| `public/ui/hud/calm-bar.png` | `640x180` | Generated (2x supersampled PNG) | `SteepHudOverlay.tsx` (Calm Meter pill) |
| `public/ui/hud/stopwatch.png` | `384x384` | Gemini Nano Banana 2x2 sheet (chroma-keyed) | `SteepHudOverlay.tsx` (Review Shift Stopwatch) |
| `public/ui/hud/bean-medallion.png` | `256x256` | Gemini Nano Banana 2x2 sheet (chroma-keyed) | `SteepHudOverlay.tsx`, `ShiftReceiptModal.tsx` |
| `public/ui/hud/open-banner.png` | `720x220` | Generated (2x supersampled PNG) | `BrewStationStartModal.tsx` (`ShiftOpenSplash`) |
| `public/ui/hud/receipt-plate.png` | `1344x756` | Gemini Nano Banana (hand-painted 16:9) | `ShiftReceiptModal.tsx` (Cozy Paper Receipt backdrop) |
| `public/ui/frames/tier-pancake.png` | `640x640` | Gemini Nano Banana (chroma-keyed) | `SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 1 frame) |
| `public/ui/frames/tier-caramel.png` | `640x640` | Nano Banana `tier-pancake` + caramel glaze | `SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 2 frame) |
| `public/ui/frames/tier-butter.png` | `640x640` | Nano Banana `tier-pancake` + butter pat | `SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 3 frame) |
| `public/ui/frames/tier-berry.png` | `640x640` | Nano Banana `tier-pancake` + whip & berries | `SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 4 frame) |
| `public/ui/sprites/crest-steepy.png` | `512x512` | Gemini Nano Banana (chroma-keyed) | `TitleScreenOverlay.tsx`, `About` / brand crest |
| `public/ui/sprites/guest-hedgehog.png` | `384x384` | Gemini Nano Banana 2x2 portraits (chroma-keyed) | `CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal |
| `public/ui/sprites/guest-fox.png` | `384x384` | Gemini Nano Banana 2x2 portraits (chroma-keyed) | `CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal |
| `public/ui/sprites/guest-rabbit.png` | `384x384` | Gemini Nano Banana 2x2 portraits (chroma-keyed) | `CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal |
| `public/ui/sprites/guest-bear.png` | `384x384` | Gemini Nano Banana 2x2 portraits (chroma-keyed) | `CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal |
| `public/ui/sprites/paw-cursor.png` | `256x256` | Gemini Nano Banana 2x2 sheet (chroma-keyed) | `UiPrimitives.tsx` (`AcChoiceBubble`), dialogue selection pointer |
| `public/ui/sprites/sleeping-owl.png` | `384x384` | Gemini Nano Banana 2x2 sheet (chroma-keyed) | `BedtimeLockOverlay.tsx`, `SleepWellnessModal.tsx` |
| `public/ui/badges/nook-hill-bg.png` | `1344x756` | Gemini Nano Banana (hand-painted 16:9) | `SleepWellnessModal.tsx` (Wellness Milestones hill backdrop) |
| `public/ui/phone/phone-frame.png` | `622x1194` | Gemini Nano Banana (chroma-keyed) | `OwlPhoneDrawer.tsx` (Handheld OwlPhone shell) |
| `public/ui/phone/app-notes.png` | `256x256` | Gemini Nano Banana (chroma-keyed) | `OwlPhoneDrawer.tsx` (Notes app tile) |
| `public/ui/phone/app-schedule.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Schedule app tile) |
| `public/ui/phone/app-sleep.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Sleep app tile) |
| `public/ui/phone/app-breathe.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Breathe app tile) |
| `public/ui/phone/app-recipes.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Recipes app tile) |
| `public/ui/phone/app-shop.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Shop app tile) |
| `public/ui/phone/app-build.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Build app tile) |
| `public/ui/phone/app-studies.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Studies app tile) |
| `public/ui/phone/app-settings.png` | `256x256` | Generated (2x supersampled PNG) | `OwlPhoneDrawer.tsx` (Settings app tile) |

## Regenerating

Run `python scripts/build_ui_assets.py` from the repository root to re-cut and slice all Gemini Nano Banana sources and rebuild all 28 PNGs across `hud/`, `phone/`, `frames/`, `sprites/`, and `badges/`.
