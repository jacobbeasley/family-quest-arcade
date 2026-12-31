# AGENTS.md — Family Quest Arcade

## Overview
**Family Quest Arcade** is part of the 14-repo **Family Quest Arcade** ecosystem — a zero-dependency, static HTML5/CSS3/Vanilla ES Modules 8-bit learning PWA hosted on GitHub Pages (`https://jacobbeasley.github.io/family-quest-arcade/`).
Portal & Family Star Trophy Room uniting all 13 standalone offline-capable PWAs in the Family Quest Arcade ecosystem on GitHub Pages (`/family-quest-arcade/`).

## Commands
Requires Node.js 20+ (no `npm install` needed):
- `npm test` — Run Node's built-in test runner (`node --test tests/*.test.js`). Always run before committing.
- `npm run build` — Build cache-busted static bundle into `dist/` (`scripts/build.mjs`) and auto-generate `sw.js` precache manifest.
- `npm run serve` — Serve locally for manual browser testing.

## Architecture & Key Files
- `index.html`, `styles/main.css` — App shell (`#app`, `#modalRoot`) and retro 8-bit UI styles.
- `src/main.js` — Scene router and crash-safe startup restoration.
- `src/storage.js` — `localStorage` persistence under `fqa_portal_v1`.
- `src/games.js` — Canonical ordered list of all 13 apps (Computer Basics → ABCs → Stories → Typing → Word Quest → Math → Lab/Kitchen → Equations → Logic/Code → Grammar → Hypothesis → Republic Runners → Pixel Office Academy) and `readFamilyStars()`.
- `src/analytics.js` — Pure cross-app aggregator (`aggregateFamilyAnalytics`) reading all 13 apps' isolated `localStorage` keys read-only + `fqa_star_ledger_v1` + `fqa_office_owner_v1`, merging players case-insensitively, backfilling pre-ledger stars, computing 14-day timelines, ranks, 8-bit badges, and CSV export.
- `src/trophy-room.js` — Interactive **Family Star Trophy Room** (Winner's Podium, Leaderboard, SVG Bar & 14-Day Timeline charts, Recent Achievements feed) and **Individual Player Printable Scorecard / Certificate**.
- `src/main.js` — Portal grid with category filters, clickable `★ FAMILY STARS ▸` Trophy Room button, mobile PWA install prompt, and `?from=arcade` link tagging when running as an installed Arcade PWA.
- `sw.js`, `manifest.webmanifest`, `src/pwa.js` — Offline PWA precaching, auto-update reload.

## Shared Ecosystem Invariants & Conventions
- **Zero runtime npm dependencies**: Keep all app code vanilla ES modules; do not introduce build-required frameworks or runtime packages.
- **Relative asset paths (`./...`)**: Required so GitHub Pages subpath hosting (`/family-quest-arcade/`) works cleanly.
- **Same-origin PWA isolation**: Keep `manifest.id` set to `"/family-quest-arcade/"`, `STORAGE_KEY = "fqa_portal_v1"`, and `sw.js` cache cleanup strictly scoped to `CACHE_PREFIX = "fqa-pwa-"` so sibling apps on `jacobbeasley.github.io` are never wiped.

- **Open-Source Attribution**: Maintain `LICENSE` (Apache-2.0, Copyright 2026 Jacob Beasley), `NOTICE` (Section 4(d) attribution), and the `🐙 GitHub Repo` link in the UI.

## Repo-Specific Invariants
- **Strict 13-game progression order** in `src/games.js` (locked in `tests/game-core.test.js`).
- **Read-only cross-app aggregation**: Never mutate any companion game's `localStorage` key; only write to `fqa_portal_v1` and `fqa_office_owner_v1`.
- **Print pagination (`@media print`)**: Keep `.app-shell` and `.trophy-two-col` as `display: block` and avoid `break-inside: avoid` on large outer `.pixel-panel` containers so multi-player Family Reports and Individual Scorecards start cleanly on Page 1.

## Testing
Run `npm test` before every commit and update `tests/*.test.js` whenever changing game logic, storage schemas, or ecosystem invariants.
