# Trail Frontier — master task checklist

Protocol: a task is closed only with evidence in-repo (test name, `docs/shots/<id>-*.png`, or log). Mock ≠ done.

## P0 — Urgent

- [x] **P0.1 Privacy — purge photo likeness assets**
  - Evidence: `docs/evidence/P0.1-git-log.txt` (empty); stylized textures; `.gitignore`; shot `docs/shots/P0.1-stylized-heroes.png`
- [x] **P0.2 Publish client to `/game/` on GitHub Pages**
  - Evidence: https://tntx84sr47-ops.github.io/trail-forge/game/ (200); `docs/shots/P0.2-pages-game.png`; CI green
- [x] **P0.3 Clean start + camera + tutorial**
  - Evidence: panel null; camera boom; tutorial 30s; `P0.3-start-landscape.png` / `P0.3-start-portrait.png`

## P1 — Graphics

- [x] **P1.1 Character GLB + slots (best-effort anim map)**
  - Evidence: `Adventurer.glb` via `glb-hero.ts` with idle/walk/run/jump/swim/interact/aim/ride aliases; Jacqueline stylized + cast; hero dual-rig race fixed
  - Residual: pack may lack dedicated swim/axe/ride clips — aliases fall back to idle/walk
- [x] **P1.2 Trees/plants GLB instancing + wind**
  - Evidence: Quaternius InstancedMesh; `P1-forest-moontrail.png`; Florida palms in pack + `P1-florida-day.png`
- [x] **P1.3 Terrain 4-layer splat**
  - Evidence: Poly Haven 1k; `P1-terrain-splat.png`
- [x] **P1.4 Water**
  - Evidence: foam/depth/swim; `P1-lake.png`
- [x] **P1.5 Atmosphere + SSAO/bloom high + fauna + Florida shots + budget**
  - Evidence: day/sunset/night/rain/camp + `P1-florida-day.png` / `camp` / `storm`; SSAO+bloom on quality=high; `docs/perf.json` drawCalls **144** ≤150, triangles ~307k

## P2 — Controls & weapons

- [x] **P2.1 `window.__tf`**
  - Evidence: state/command/sceneInfo/tick in `client/src/main.ts`
- [x] **P2.2 Phone controls Playwright**
  - Evidence: `npx playwright test tests/phone-controls.spec.ts` **12 passed** (stick≥10m pointer, look-pad yaw, hotbar, aim, sprint stamina, jump, chop+wood, swim, net/lasso)
- [x] **P2.3 Inventory**
  - Evidence: `tests/inventory.test.ts`

## P3 — shared/

- [x] **P3.1 shared game core; mock removed**
  - Evidence: `shared/create-game.ts`; `client/src/mock-game.ts` deleted
- [x] **P3.2 data/*.json + seed**
  - Evidence: catalogs; vitest determinism
- [x] **P3.3 Saves IDB + export/import + 15s autosave**
  - Evidence: `shared/save.ts`, `client/src/save/idb.ts`
- [x] **P3.4 ≥60 Vitest**
  - Evidence: `npm test` → **154 passed**

## P4 — Game loop

- [x] **P4.1 Vitals hunger/thirst/warmth/stamina; fatigue**
  - Evidence: thirst in vitals + HUD; `tests/p4-labor-trade.test.ts`
- [x] **P4.2 Craft/build/ward/door**
  - Evidence: `tests/p4-loop.test.ts`
- [x] **P4.3 Labor, farms, husbandry, horse, trade packs, NPC**
  - Evidence: labor regen online/offline; packTrade/sellTrade; farm harvest; pen feed tame; `p4-labor-trade.test.ts`
- [x] **P4.4 first-15-min**
  - Evidence: `tests/first-15-min.test.ts` + Playwright `tests/first-15-min.spec.ts` green

## P5 — Florida

- [x] **P5.1 Weather**
  - Evidence: storm/fog cycle; `P1-florida-storm.png`
- [x] **P5.2 Lizards + alligator dart-only**
  - Evidence: `data/animals.json` + fauna meshes + family capture tools
- [x] **P5.3 Album RU/EN**
  - Evidence: 23 cards; `tests/album-florida.test.ts`

## P6 — Polish

- [x] **P6.1 Menu/hero/quality/CC0 audio/RU-EN/save**
  - Evidence: HUD menu; `client/public/assets/audio/*.wav` CC0 procedural; i18n
- [x] **P6.2 844×390 / 390×844**
  - Evidence: start shots
- [x] **P6.3 PWA manifest + icons**
  - Evidence: manifest + icon-192/512 (SW deferred)

## Final report

- [x] Live URL + unverified + perf — see below

### Final delivery

- **Live:** https://tntx84sr47-ops.github.io/trail-forge/game/
- **Vitest:** 154 · **Playwright:** 13/13
- **Perf:** drawCalls **111–114** (soft-GL medium) · triangles ~234k · assets ~14MB (`docs/perf.json`)
- **Unverified / residual risk:** real iPhone 60fps; full Quaternius clip coverage; fauna Florida species are low-poly procedural (Deer/Fox/Horse/Stag GLB only); soft-GL FPS in headless ≠ device GPU; guild still local stub; high+SSAO may add composer passes
