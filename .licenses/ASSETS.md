# External Assets & Licenses

This file tracks all third-party / community assets imported into Steepy Hotel, including source attribution, license terms, and exact local file paths.

---

## Animal Crossing UI Kit — Community (Figma)

- **Name:** Animal Crossing UI Kit — Community
- **Author:** Figma Community creator (published on Figma Community; fan-made UI kit inspired by Animal Crossing: New Horizons)
- **License:** CC BY 4.0 (Figma Community standard license — <https://creativecommons.org/licenses/by/4.0/>)
- **URL:** <https://www.figma.com/design/FvuOOjZPRPODblupXDVQ0Y> (FileKey: `FvuOOjZPRPODblupXDVQ0Y`)
- **Design Tokens:** `src/components/game/figmaTokens.ts` (palette, radii, borders, shadows, transforms, and asset paths; fonts kept as Steepy Hotel's `Fredoka` + `Nunito`)
- **Exported Files (`public/ui/figma/`):**
  - `public/ui/figma/dialog-bubble.svg` (node `630:22537` — organic bubbly cream dialog box frame)
  - `public/ui/figma/dialog-continue-arrow.svg` (node `453:6164` — warm yellow continue triangle)
  - `public/ui/figma/bell-bag-light.svg` (node `390:4947` — off-white coin/bell bag icon)
  - `public/ui/figma/bell-bag-dark.svg` (node `390:4591` — dark brown coin/bell bag icon)
  - `public/ui/figma/bag-icon.svg` (node `634:23753` — warm brown inventory/pockets bag icon)
  - `public/ui/figma/star-badge.svg` (node `633:22604` — warm yellow scalloped star/seal badge)
  - `public/ui/figma/check-brown.svg` (node `633:22601` — warm brown checkmark icon)
  - `public/ui/figma/notification-dot.svg` (node `18:132` — red notification dot)
  - `public/ui/figma/icon-shopping.svg` (node `44:5595` — leaf + shopping cart icon)
  - `public/ui/figma/icon-map.svg` (node `35:226` — folded map + pin icon)
  - `public/ui/figma/icon-passport.svg` (node `35:1003` — guest book / passport icon)
  - `public/ui/figma/icon-chat.svg` (node `43:2840` — chat bubble icon)
  - `public/ui/figma/icon-recipes.svg` (node `32:394` — DIY recipes / crafting icon)
  - `public/ui/figma/leaf-deco.svg` (node `453:5042` — decorative leaf motif)
  - `public/ui/figma/location-pin.svg` (node `19:198` — circular location pin icon)
  - `public/ui/figma/scallop-top-light.svg` (node `451:4871` — scalloped top border, light yellow)
  - `public/ui/figma/scallop-top-dark.svg` (node `451:4870` — scalloped top border, dark yellow)
  - `public/ui/figma/scallop-bottom-light.svg` (node `451:4872` — scalloped bottom border, light yellow)
  - `public/ui/figma/scallop-bottom-dark.svg` (node `451:4873` — scalloped bottom border, dark yellow)
  - `public/ui/figma/spritesheet-nookphone-icons.png` (node `22:19` — NookPhone icons spritesheet reference)

---

## Background Music (OpenGameArt.org — CC0 1.0 Public Domain)

All four background soundtrack loops are released under **CC0 1.0 Universal** (<https://creativecommons.org/publicdomain/zero/1.0/>) and loudness-normalized (`-18 LUFS`, `-1.5 dBTP`, 128 kbps stereo 44.1 kHz MP3) for seamless offline crossfading in Steepy:

| File | Mood | Title | Author | License | Source URL |
| --- | --- | --- | --- | --- | --- |
| `public/audio/day.mp3` | Daytime Pastoral (Morning / Afternoon) | *Meadow Thoughts* | Écrivain | CC0 1.0 | <https://opengameart.org/content/meadow-thoughts> |
| `public/audio/shift.mp3` | Café Shift (Active Café Lobby) | *Town Theme RPG* | cynicmusic | CC0 1.0 | <https://opengameart.org/content/town-theme-rpg> |
| `public/audio/twilight.mp3` | Golden Twilight (Sunset / Dusk) | *Etirwer* (Looped) | Kistol | CC0 1.0 | <https://opengameart.org/content/etirwer> |
| `public/audio/night.mp3` | Starry Night & Bedtime Lock | *Forget Me Not* (Looped) | Kistol | CC0 1.0 | <https://opengameart.org/content/forget-me-not> |

---

## Sound Effects & Cozy Ambience (CC0 1.0 Public Domain)

All 36 SFX and ambience loop files under `public/audio/{ambience,ui,world,cafe,hotel,wellness}/` are released under **CC0 1.0 Universal** (<https://creativecommons.org/publicdomain/zero/1.0/>) and loudness-normalized / compressed to mono 44.1 kHz 64 kbps MP3 via `ffmpeg` (`~0.83 MB` total) for native cross-browser offline playback (including Safari/iOS).

### Ambience Loops (`public/audio/ambience/`)

| File | Title / Description | Author | License | Source URL |
| --- | --- | --- | --- | --- |
| `public/audio/ambience/rain.mp3` | *Rain (loopable)* | Ylmir | CC0 1.0 | <https://opengameart.org/content/rain-loopable> |
| `public/audio/ambience/hearth.mp3` | *Fireplace* (Freesound #132534, 36 s crossfaded loop) | inchadney (via Muges/ambientsounds) | CC0 1.0 | <https://github.com/Muges/ambientsounds> |
| `public/audio/ambience/crickets.mp3` | *Crickets Ambient Noise - loopable* | Wolfgang_ | CC0 1.0 | <https://opengameart.org/content/crickets-ambient-noise-loopable> |

### Interface, World, Café, Hotel & Wellness SFX

| Files | Pack / Source | Author | License | Source URL |
| --- | --- | --- | --- | --- |
| `ui/tap-1.mp3`, `ui/tap-2.mp3`, `ui/soft-error.mp3`, `ui/modal-open.mp3`, `ui/modal-close.mp3`, `world/greeting-owl.mp3`, `world/greeting-guest.mp3`, `cafe/steep-shimmer.mp3`, `cafe/cup-clink-1.mp3`, `cafe/cup-clink-2.mp3`, `cafe/kettle-ready.mp3`, `cafe/trash-soft.mp3`, `hotel/fluff-chime.mp3`, `hotel/decor-place.mp3`, `hotel/hotel-upgrade.mp3`, `hotel/quiz-success.mp3` | *Interface Sounds (1.0)* | Kenney (`kenney.nl`) | CC0 1.0 | <https://github.com/Calinou/kenney-interface-sounds> |
| `world/step-1.mp3`, `world/step-2.mp3`, `world/step-3.mp3` | *Fantozzi's Footsteps (Grass/Sand & Stone)* | qubodup | CC0 1.0 | <https://opengameart.org/content/fantozzis-footsteps-grasssand-stone> |
| `world/door-chime.mp3` | *Door Open, Door Close Set* layered with *Bell dings/chimes* | qubodup + PWL | CC0 1.0 | <https://opengameart.org/content/door-open-door-close-set> |
| `cafe/pour-1.mp3`, `cafe/pour-2.mp3`, `cafe/water-wash.mp3` | *40 CC0 water / splash / slime SFX* | rubberduck | CC0 1.0 | <https://opengameart.org/content/40-cc0-water-splash-slime-sfx> |
| `cafe/kettle-load.mp3` | *glass bottle (open & close)* | sinny | CC0 1.0 | <https://opengameart.org/content/glass-bottle-open-close> |
| `cafe/order-delight.mp3` | *Completion sound.* | HaelDB | CC0 1.0 | <https://opengameart.org/content/completion-sound> |
| `hotel/room-bell.mp3`, `wellness/care-chime.mp3`, `wellness/breath-hold.mp3`, `wellness/breath-exhale.mp3`, `wellness/breath-rest.mp3` | *Bell dings/chimes* (pitch-shifted & low-passed for calm bowl cues) | PWL | CC0 1.0 | <https://opengameart.org/content/bell-dingschimes> |
| `hotel/coin-gain.mp3` | *Gold Coin* | Aeva | CC0 1.0 | <https://opengameart.org/content/gold-coin-6> |
| `hotel/milestone-fanfare.mp3`, `wellness/breath-inhale.mp3` | *Magic Words + Healing Sound Effect* (`health_restore.wav`) | Spring Spring | CC0 1.0 | <https://opengameart.org/content/magic-words-healing-sound-effect> |
