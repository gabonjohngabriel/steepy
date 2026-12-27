# Steepy Audio Asset Pack (`public/audio/`)

Local, offline-ready **CC0 1.0 Public Domain** audio assets used by the game. Replace any `.mp3` in place with the same filename to customize sounds without changing code.

- **Root (`day.mp3`, `shift.mp3`, `twilight.mp3`, `night.mp3`):** Background soundtrack loops managed by `src/shared/utils/music.ts`.
- **Subdirectories (`ambience/`, `ui/`, `world/`, `cafe/`, `hotel/`, `wellness/`):** Sound effects and cozy ambience loops managed by `src/shared/audio/`.

All files are encoded as mono 44.1 kHz MP3 (64 kbps) for universal cross-browser playback (including Safari/iOS). If a file fails to fetch or decode, `src/shared/audio/proceduralFallback.ts` automatically synthesizes a gentle fallback tone.

See [`.licenses/ASSETS.md`](../../.licenses/ASSETS.md) for full source URLs, authors, and license terms.
