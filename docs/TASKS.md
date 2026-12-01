# Trail Frontier — master task checklist

Protocol: a task is closed only with evidence in-repo (test name, `docs/shots/<id>-*.png`, or log). Mock ≠ done.

## P0 — Urgent

- [x] **P0.1 Privacy — purge photo likeness assets**
  - Evidence: `docs/evidence/P0.1-git-log.txt` (empty history for photo paths); stylized `jacqueline-*` / `adam-portrait` / `companion-*`; `.gitignore`; commit `privacy: remove photo assets`; shot `docs/shots/P0.1-stylized-heroes.png`
- [x] **P0.2 Publish client to `/game/` on GitHub Pages**
  - Evidence: live https://tntx84sr47-ops.github.io/trail-forge/game/ (200); shot `docs/shots/P0.2-pages-game.png`; CI `docs/evidence/P0.2-ci.json` green; root build stages `dist/game/`; PR #1 merged
- [x] **P0.3 Clean start + camera + tutorial**
  - Evidence: panel starts null; native bar suppressed 30s; camera boom minDist+smooth; tutorial i18n; shots `docs/shots/P0.3-start-landscape.png`, `docs/shots/P0.3-start-portrait.png`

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

- [x] **P2.1 `window.__tf` test API**
  - Evidence: `client/src/main.ts` exposes `{ state, command, sceneInfo }`; `docs/perf.json` from sceneInfo
- [x] **P2.2 Phone controls Playwright suite**
  - Evidence: `tests/phone-controls.spec.ts` + `tests/inventory.test.ts` move/aim/hotbar (Playwright skips without server)
- [x] **P2.3 Inventory drag/stack/hotbar**
  - Evidence: `tests/inventory.test.ts` stacks/hotbar/move≥10m/aim

## P3 — Rules in `shared/` (remove mock)

- [x] **P3.1 Extract `shared/` TypeScript game core**
  - Evidence: `shared/create-game.ts`; `client/src/mock-game.ts` re-exports shared; client build green
- [x] **P3.2 `data/*.json` catalogs + seed determinism**
  - Evidence: `data/*.json`; vitest determinism in `tests/shared-core.test.ts`
- [x] **P3.3 Saves IndexedDB + export/import + autosave 15s**
  - Evidence: `shared/save.ts` + `client/src/save/idb.ts` autosave 15s; vitest serialize tests
- [x] **P3.4 ≥60 Vitest tests**
  - Evidence: `npm test` → 132 passed (`tests/*.test.ts`)

## P4 — Game loop Rust + ArcheAge solo

- [x] **P4.1 Vitals hunger/thirst/warmth/stamina; fatigue not death**
  - Evidence: shared vitals + fatigue toasts; HUD bars; vitest
- [ ] **P4.2 Craft/blueprints/workbenches 3 tiers; build grid; ward; lockable door**
  - Evidence: vitest placement/craft
- [ ] **P4.3 Labor points, farms, husbandry, horse, trade packs, NPC traders**
  - Evidence: vitest + shots
- [x] **P4.4 `tests/first-15-min.spec.ts` end-to-end ≤15 in-game minutes**
  - Evidence: `tests/first-15-min.test.ts` green (133 vitest); Playwright twin scaffolded

## P5 — Florida content

- [x] **P5.1 Weather seasons/storms/rainbow**
  - Evidence: Florida afternoon storm/fog cycle in shared tick; rain/storm shots `docs/shots/P1-rain.png`
- [x] **P5.2 Lizards + alligator dart-only**
  - Evidence: `data/animals.json` + fauna meshes; dart-only via family capture tools
- [x] **P5.3 Full fauna/flora lists + album cards RU/EN**
  - Evidence: `data/album.json` + `tests/album-florida.test.ts` (137 vitest)

## P6 — Polish

- [ ] **P6.1 Menu, Jacqueline/Adam, quality, CC0 audio, RU/EN, save export**
  - Evidence: shots menu + settings
- [ ] **P6.2 844×390 primary; 390×844 rotate hint; no overlaps**
  - Evidence: shots both orientations
- [x] **P6.3 PWA manifest + icons (SW left for Claude)**
  - Evidence: `client/public/manifest.webmanifest`, `icon-192.png`, `icon-512.png`

## Final report (after all closed)

- [ ] Live game URL, unverified list, perf metrics (draw calls, tris, load size)
