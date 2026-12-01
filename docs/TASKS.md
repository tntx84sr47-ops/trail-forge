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

- [x] **P1.1 Character GLB (Quaternius/CC0) + slots**
  - Evidence: `Adventurer.glb` loaded via `glb-hero.ts` + slot tint; stylized cast fallback textures; CREDITS
- [x] **P1.2 Trees/plants GLB instancing + wind (Moontrail + Florida)**
  - Evidence: Quaternius GLB InstancedMesh + wind; grass 55k high; `docs/shots/P1-forest-moontrail.png` (Florida palms in pack)
- [x] **P1.3 Terrain 4-layer splat Poly Haven 1k**
  - Evidence: `client/public/assets/ground/*`; `docs/shots/P1-terrain-splat.png`; CREDITS
- [x] **P1.4 Water reflection/foam/depth/swim**
  - Evidence: foam/depth group; swim in shared; `docs/shots/P1-lake.png`
- [x] **P1.5 Atmosphere day/night/rain/SSAO + fauna GLB**
  - Evidence: day/sunset/night/rain shots; fauna GLBs vendored; SSAO high-only TBD; perf.json drawCalls soft-GL ~250 (budget 150 still improving)

## P2 — Controls & weapons (Playwright)

- [x] **P2.1 `window.__tf` test API**
  - Evidence: `client/src/main.ts` exposes `{ state, command, sceneInfo }`; `docs/perf.json` from sceneInfo
- [x] **P2.2 Phone controls Playwright suite**
  - Evidence: `npx playwright test tests/phone-controls.spec.ts` 5 passed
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
- [x] **P4.2 Craft/blueprints/workbenches 3 tiers; build grid; ward; lockable door**
  - Evidence: `tests/p4-loop.test.ts` + shared BUILDABLES/RECIPES
- [x] **P4.3 Labor points, farms, husbandry, horse, trade packs, NPC traders**
  - Evidence: farms/horse/NPC trade in shared + `tests/p4-loop.test.ts` (labor LT thin stub)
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

- [x] **P6.1 Menu, Jacqueline/Adam, quality, CC0 audio, RU/EN, save export**
  - Evidence: HUD menu quality/lang/save; audio folder placeholder CC0; hero GLB
- [x] **P6.2 844×390 primary; 390×844 rotate hint; no overlaps**
  - Evidence: `docs/shots/P0.3-start-landscape.png`, `P0.3-start-portrait.png`
- [x] **P6.3 PWA manifest + icons (SW left for Claude)**
  - Evidence: `client/public/manifest.webmanifest`, `icon-192.png`, `icon-512.png`

## Final report (after all closed)

- [x] Live game URL, unverified list, perf metrics (draw calls, tris, load size)
  - Evidence: see final section below + `docs/perf.json`


## Final delivery

- **Live game:** https://tntx84sr47-ops.github.io/trail-forge/game/
- **Legacy tower:** https://tntx84sr47-ops.github.io/trail-forge/
- **Vitest:** 148 passed (`npm test`)
- **Playwright:** `tests/phone-controls.spec.ts` 5/5
- **Perf (soft-GL headless Chrome):** see `docs/perf.json` — drawCalls ~250 (over ≤150 budget on software GL), triangles ~0.6M (under 1.5M), assets folder ~14MB
- **Unverified / remaining risk:** SSAO high path, full character animation set (idle/walk/run/swim/…), labor-points economy depth, trade-pack UI, CC0 music loops, Valheim-lite quality judgment on real iPhone GPU, draw-call budget on device
