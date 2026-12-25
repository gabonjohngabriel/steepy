# Confirmed Statement of Intent — Steepy Hotel Polish Pass

- **Date confirmed:** 2026-12-25 (21-question interview)
- **Outcome:** Fix the broken play experience, make Review Mode actually review PDF content, make hotel rentals visible and interactive, then upgrade visuals with Blender + the Animal Crossing Figma UI Kit.
- **Order:** git baseline → bugs → PDF quiz → hotel rentals → visual upgrade.
- **Bugs:** 3D "?" / drink icon + green→yellow→red patience bar over guests · E interacts with nearest guest or station, with an "E" prompt · top-left orders stack vertically (max 3 + "+N more") · take-order uses a bottom Animal Crossing dialog with name tag · hint toasts become a top-center pill (auto-hide 4 s, centered text; keep Fredoka + Nunito) · remove the white oblong in the brew modal · fix the jumping pillow · fix overlapping built-in models and stop overlapping decor placement.
- **PDF quiz:** take order → one question in the dialog → brew; wrong answer shows correct answer + PDF source line, still brew with a smaller tip · Gemini via a Cloudflare Worker proxy (key is a Worker secret; same-origin only) with an offline generator fallback · Notes shelf gets a Practice tab (flashcards + 10-question quiz); missed questions return more often · Calm & Sleep guides become 3 tips + a "Why (evidence)" fold-out.
- **Hotel:** guest checks in at front desk (E) → rides the lift → sleeps ~60 s → checks out paying beans → tidying the room asks one quiz question.
- **Visuals:** Animal Crossing look (rounded, beveled, toon-shaded) keeping black outlines · Blender order: hotel + furniture → trees/rocks → characters · CC0 + CC-BY assets allowed, credited in `.licenses/` · Figma map: Phone→OwlPhone, Dialog→order dialog + pills, Shopping→decor shop, Inventory→brew ingredients, Spritesheet→icons.
- **Hosting:** game + Worker on Cloudflare, one domain.
- **Out of scope:** font change, accounts/cloud sync, a general backend, native builds, Gemini key in `.env` or client code, user-pasted keys.
