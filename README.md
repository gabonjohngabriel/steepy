<div align="center">

<img src="./public/ui/brand/steepy.svg" alt="Steepy logo" width="180" />

# Steepy

**A cozy 3D café & theme hotel for study, calm, and sleep.**

[![Live App](https://img.shields.io/badge/Live-steepy.workers.dev-6FB07B?style=flat-square)](https://steepy.gabonjohngabriel.workers.dev)
[![React 19](https://img.shields.io/badge/React-19-4A3525?style=flat-square)](#tech-stack)
[![Three.js](https://img.shields.io/badge/Three.js-3D-D47452?style=flat-square)](#tech-stack)
[![License: MIT](https://img.shields.io/badge/License-MIT-F6C453?style=flat-square)](./LICENSE)

_Brew warm drinks for woodland guests, turn PDF notes into quick quizzes, unwind with calm rituals, and build your own little getaway — all saved right on your device._

</div>

---

## Features

| Area                         | Highlights                                                                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **3D Café & Terrace**        | Serve tea to 8 woodland visitors, run a tactile kettle-and-pantry flow, and decorate your terrace (including seasonal Pasko decor).    |
| **Cutaway Theme Hotel**      | Build, furnish, and upgrade cozy rooms as guests check in after a warm cup.                                                            |
| **Study & Smart Quizzes**    | Upload PDF notes for Multiple Choice, Identification, Fill-in-the-Blank, and Matching quizzes — powered by Gemini or offline fallback. |
| **Calm & Sleep Rituals**     | Burnout radar, guided breathing, gentle sleep curfew, and daily planning.                                                              |
| **Health Hub & Reports**     | Optional vitals tracking (BP, glucose, weight, sleep, cycle, meds), offline OCR (`tesseract.js`), and 1-tap 7-day PDF/PNG exports.     |
| **Local-First & Cozy Audio** | Adaptive day, twilight, and night music with SFX, stored in `localStorage` & IndexedDB — zero login wall.                              |

## How to Run

### 1. Run Locally (no API key needed)

Requires **Node.js** and **pnpm** (or `npm`).

```bash
pnpm install
pnpm run dev
```

Open `http://localhost:5173`. Offline quizzes work right out of the box.

### 2. Enable AI Quizzes _(optional)_

To enable Gemini-powered quiz generation via the Cloudflare Worker (`/api/*`), create a gitignored `.dev.vars` file at the repo root:

```env
GEMINI_API_KEY=your-key-here
```

Then run the Worker alongside Vite (or build first to serve everything from `http://127.0.0.1:8787`):

```bash
# With Vite HMR on :5173 (proxies /api to :8787)
pnpm run cf:dev

# Or standalone Worker serving the built app
pnpm run build && pnpm run cf:dev
```

> Optional: set `VITE_GOOGLE_CLIENT_ID` in `.env` to enable Google Calendar sync.

### 3. Test, Build & Deploy

```bash
pnpm exec vitest run   # Unit tests & architecture guardrails
pnpm exec tsc -b       # Type-check
pnpm run build         # Production build → dist/
```

To deploy to Cloudflare Workers:

```bash
pnpm exec wrangler secret put GEMINI_API_KEY
pnpm run cf:deploy
```

## Tech Stack

React 19 · TypeScript · Vite · Tailwind CSS · Three.js · Zustand · Recharts · `pdfjs-dist` · `tesseract.js` · Cloudflare Workers

## More

- **Architecture:** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **Evidence & Citations:** [research/RESEARCH_AND_PRIOR_ART.md](./research/RESEARCH_AND_PRIOR_ART.md)
- **License:** [MIT](./LICENSE)

<sub>Steepy's wellness and health journaling tools are for personal reflection and licensed medical-professional reference only — not a medical diagnosis or substitute for care.</sub>
