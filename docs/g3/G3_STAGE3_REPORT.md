# G3 Stage 3 — villages, camp and farms (integration candidate)
Base: main eb3b36a57934bfe5742e4fde8537bf6f19b1df4f. Apply after Stage 1 assets and Stage 2 code. Stage 3 files replace same paths from Stage 2. Keep A1/A2/G1/G2 integration changes in main; no full main or terrain replacement.

## Changed/new files
- `client/src/render/models.ts`: keeps existing GLB/rock exports; projects UV onto main/wall geometry, classifies main faces using existing baked colors and approximate roof heights, samples appropriate wood/stone/shingles/thatch/metal without increasing GLB primitive count; plaster wall maps; shared night emission; chimney locations from scripts/gen-models.mjs. Classification is heuristic (not explicit material IDs). Shader has NOT been compiled on a real GPU.
- `client/src/world/village-meshes.ts`: procedural fallback textured facades and roofs, merged frames and windows, common emissive material, stage-aware fallback. Retains `createNativeBuildingMesh` and fallback/GLB contracts.
- `client/src/world/builds.ts`: extends Stage 2 with optional GameState and heightAt, five instance pools for village decoration (max six houses), one bounded smoke point batch, four crop sprite batches plus one soil bed batch (max 12 farms), day/night windows. Fixes grid/dust raycast so visual-only particles and snap grid do not become camera colliders. Crops read actual FarmPlot.ready/growT and FARM_CFG/skillEffects; no gameplay changes. Skips chimney smoke on low or battery saver.
- `client/src/render/signposts.ts`: uses trim sheet bands, retains existing merged shape and `signpost-ghost` child.
- `client/src/render/camp.ts`: extracted camp function, textured pier/floor/poles/stone fire ring; retains `camp-props`, `camp-tent`, `campfire`, `flame`, `smoke-0..3` and PointLight contract used by main.

## Two integration edits (NOT already applied; instructions only)
1. In `client/src/render/terrain.ts`, remove the entire existing exported `createCampProps(game: Game): THREE.Group` function, from its declaration through its closing brace immediately before `/** Soft contact blob under feet (characters / animals). */`. Replace that function with exactly:
```ts
export { createCampProps } from './camp';
```
Keep all other terrain code, G1 changes and imports used elsewhere. The existing main terrain import remains compatible. If G1 has independently moved camp, keep just one implementation/re-export, inspect before replacing.
2. In `client/src/main.ts`, replace only the existing line:
```ts
  builds.sync(game.state.builds, game.state.ward.on, game.state.camp, game.state.ward.radius, p.position);
```
with:
```ts
  builds.sync(game.state.builds, game.state.ward.on, game.state.camp, game.state.ward.radius, p.position, game.state, game.heightAt, renderer.info.render.calls);
```
This enables real farm state, time-of-day and terrain height for visuals. No other changes to main.ts, no new imports there. Do not overwrite A1/A2/G1/G2 modifications.

## Evidence and limitations
- Actual TypeScript transpileModule diagnostics: 0 errors on all five Stage 3 TS files. This is syntax/transpile validation, not semantic project typecheck.
- Isolated math assertions passed (actual source transpiled with minimal mocked Three math/attribute classes): deterministic UID hash, north tint, bottom AO, box UV, day/night curve, 4-stage readiness. No renderer or actual Three dependency used for these assertions.
- Full `npx tsc --noEmit -p .`, `npx tsc --noEmit -p client`, `npx vitest run`: NOT RUN. Container cannot resolve github.com; no complete checkout or dependencies. Source read through GitHub connector. No GPU/WebGL shader compile, visual E2E or real iPhone test. No commits pushed.
- Added batches can cost up to 11 extra visible draw calls before shadow/composer passes (5 decor, 1 smoke, 5 farm), not measured. Existing caps retained; does not prove ≤150. GLB surfaces remain grouped into original primitives; not full village-wide static merge. Extra props are visual only; not collision-aware placement validation. Day/night uses emission, not additional dynamic window lights. Smoke locations are based on original generator metadata. Some fallback/GLB dimensions vary; placement and collisions are not changed in simulation.
- Vertex-color AO/edge/moss is an approximation, not physically baked AO; moss/dirt/cracks/soot decals supplied as assets but not individually applied. Runtime uses height bump maps for painted materials, optional generated normal maps excluded from asset distribution.
- Art source: Stage 1 procedural maps + original Set 8 cutout artwork; not nine independently painted source images. Style/art acceptance pending.

## Benchmark and screenshots (unmeasured)
| Scene (844x390) | BEFORE mean/p95 ms | AFTER mean/p95 ms | AFTER draw calls | Evidence |
|---|---|---|---|---|
| Camp | — | — | — | not run |
| Construction | — | — | — | not run |
| Village day | — | — | — | not run |
| Village night | — | — | — | not run |
Use the G1 bench implementation after verifying original baseline on the same device, seed, route, quality and DPR. Compare Medium frame time within 10%, village ≤150 calls, and capture actual screenshots. No in-game before/after screenshots are supplied because game execution is unavailable; do not treat art previews as engine renders. No full acceptance claim.

## Review update
Verified original builds/models/village/signpost blobs unchanged against the previous base. Added distinct bounded geometries for cabin, tent, furnace, campfire, cart and ward cabinet; ghost uses same geometry. Visual-only ghost edge raycast disabled. No common assets/loader.ts exists on this base.
New decoration gate: disables optional village props/smoke at previous frame calls >=145; restores <=125 after 3 s. This is not a measured guarantee of the budget. Use current renderer calls from the existing main frame. Original createCampProps function is identical between the old and new base; remove the now-unused mergeGeometries import from terrain.ts (no other use).
