# Trail Frontier — master task checklist

Protocol: a task is closed only with evidence in-repo (test name, `docs/shots/<id>-*.png`, or log). Mock ≠ done.

## P0 — Urgent

- [ ] **P0.1 Privacy — purge photo likeness assets**
  - Evidence: `git log --all -- client/public/assets/characters/*-ref.jpg client/public/assets/characters/*-face.* client/public/assets/characters/hero-*.jpg client/public/assets/characters/adam-*.jpg` empty of blobs; stylized replacements in `client/public/assets/characters/`; `.gitignore` patterns; commit `privacy: remove photo assets`; shot `docs/shots/P0.1-stylized-heroes.png`
- [ ] **P0.2 Publish client to `/game/` on GitHub Pages**
  - Evidence: workflow publishes root legacy + `client` → `/game/`; PR preview; live `https://tntx84sr47-ops.github.io/trail-forge/game/`; shot `docs/shots/P0.2-pages-game.png`; green CI log
- [ ] **P0.3 Clean start + camera + tutorial**
  - Evidence: no trader dialog / HUD panels at spawn; camera raycast clearance; 3 tutorial tips first 30s; shots `docs/shots/P0.3-start-landscape.png`, `docs/shots/P0.3-start-portrait.png`

## P1 — Graphics (Valheim-lite / ArcheAge low-poly)

- [ ] **P1.1 Character GLB (Quaternius/CC0) + slots**
  - Evidence: GLB in `client/public/assets/`; CREDITS; shots `docs/shots/P1-hero-adam.png`; Jacqueline cast specs
- [ ] **P1.2 Trees/plants GLB instancing + wind (Moontrail + Florida)**
  - Evidence: no cylinder poles; 50k grass; shots `docs/shots/P1-forest-moontrail.png`, `docs/shots/P1-florida-palms.png`
- [ ] **P1.3 Terrain 4-layer splat Poly Haven 1k**
  - Evidence: textures credited; shot `docs/shots/P1-terrain-splat.png`
- [ ] **P1.4 Water reflection/foam/depth/swim**
  - Evidence: shot `docs/shots/P1-lake.png`
- [ ] **P1.5 Atmosphere day/night/rain/SSAO + fauna GLB**
  - Evidence: shots `docs/shots/P1-day.png`, `P1-sunset.png`, `P1-night.png`, `P1-rain.png`; `docs/perf.json` within budget

## P2 — Controls & weapons (Playwright)

- [ ] **P2.1 `window.__tf` test API**
  - Evidence: `{ state, command, sceneInfo }` documented; used by specs
- [ ] **P2.2 Phone controls Playwright suite**
  - Evidence: `tests/phone-controls.spec.ts` green in CI
- [ ] **P2.3 Inventory drag/stack/hotbar**
  - Evidence: covered by phone-controls or inventory spec

## P3 — Rules in `shared/` (remove mock)

- [ ] **P3.1 Extract `shared/` TypeScript game core**
  - Evidence: `client/src/mock-game.ts` deleted; imports from shared
- [ ] **P3.2 `data/*.json` catalogs + seed determinism**
  - Evidence: files present; vitest seed tests
- [ ] **P3.3 Saves IndexedDB + export/import + autosave 15s**
  - Evidence: vitest + manual export round-trip log
- [ ] **P3.4 ≥60 Vitest tests**
  - Evidence: root `npm test` green in CI

## P4 — Game loop Rust + ArcheAge solo

- [ ] **P4.1 Vitals hunger/thirst/warmth/stamina; fatigue not death**
  - Evidence: vitest + shot HUD
- [ ] **P4.2 Craft/blueprints/workbenches 3 tiers; build grid; ward; lockable door**
  - Evidence: vitest placement/craft
- [ ] **P4.3 Labor points, farms, husbandry, horse, trade packs, NPC traders**
  - Evidence: vitest + shots
- [ ] **P4.4 `tests/first-15-min.spec.ts` end-to-end ≤15 in-game minutes**
  - Evidence: spec green unattended

## P5 — Florida content

- [ ] **P5.1 Weather seasons/storms/rainbow**
  - Evidence: shots weather set
- [ ] **P5.2 Lizards + alligator dart-only**
  - Evidence: catalog + shots
- [ ] **P5.3 Full fauna/flora lists + album cards RU/EN**
  - Evidence: album shots; invasive/protected tags

## P6 — Polish

- [ ] **P6.1 Menu, Jacqueline/Adam, quality, CC0 audio, RU/EN, save export**
  - Evidence: shots menu + settings
- [ ] **P6.2 844×390 primary; 390×844 rotate hint; no overlaps**
  - Evidence: shots both orientations
- [ ] **P6.3 PWA manifest + icons (SW left for Claude)**
  - Evidence: `manifest.webmanifest` + icons in repo

## Final report (after all closed)

- [ ] Live game URL, unverified list, perf metrics (draw calls, tris, load size)
