# REPLY P1 stage 4 — GPU memory, context loss, leaks | Claude-B | 2026-12-04

**Status: IN REVIEW.** Base: `55d7249` + **REPLY-P1-stage2/3** patches (apply them first; stage 4 builds on `gpu-mem.ts` and `measure-load.mjs` from stage 1). HANDOFF line for the lead: `Claude-B | IN REVIEW: P1 stage 4 — GPU budgets per tier, context-loss check, leak test; found and fixed a real leak (fauna/resource views removed without dispose: 5-min run 512→1518 geometries, GPU buffers 8.9→18.3 MB; after the fix flat for 10 min). tsc root+client OK, vitest 753/753. Next: B1 handoff / P2.`

## What
- **Real leak found and fixed.** 10-minute teleport run showed the renderer keeping ~1500 geometries while the scene held ~200.
  - Cause 1: `actors/fauna.ts` — animals, horses and NPCs left the view with `group.remove(m)` and no `dispose()`, then were rebuilt on return.
  - Cause 2: `world/resources.ts` — resource nodes, same pattern.
  - Fix: `client/src/render/dispose.ts` (`disposeOwnedGeometry`) frees only geometry the view built itself. Subtrees marked `userData.sharedGeo` are skipped: GLB clones (`glb-fauna.ts` holder) and tree/stone templates.
  - Result: renderer geometries 183–190 vs ~200 in scene, GPU buffers 5.4–6.1 MB flat, heap flat for 10 min.
- **Budgets per tier:** `GPU_BUDGET_MB` + `overBudget()` in `client/src/render/gpu-mem.ts`; `measure-load.mjs` reads the table and sets exit code 1 when over.
- **`scripts/check-context-loss.mjs`:** `WEBGL_lose_context` → restore; checks the sim keeps advancing, the picture comes back, no errors. Default path and `ktx=1`.
- **`scripts/leak-test.mjs`:** teleports through 5 places, day/night and weather; samples GL memory, geometries, textures, heap; `--min --q --ktx --warm --dist`; exit 1 on leak, budget breach or page error. Budgets are applied to the KTX2 path only.
- **`window.__tf.sceneGeoms()`:** debug count of geometries reachable from the scene (to tell a leak from legitimate growth).

## Files
`client/src/render/dispose.ts` (new), `client/src/actors/fauna.ts`, `client/src/actors/glb-fauna.ts` (1 flag), `client/src/world/resources.ts`, `client/src/render/gpu-mem.ts`, `client/src/main.ts` (+`sceneGeoms`), `scripts/{check-context-loss,leak-test,measure-load}.mjs`, `docs/LOAD.md` ("ПОСЛЕ этапа 4"), `docs/load/leak-*.json`.

## HOOKS
`client/src/main.ts`: one debug method `sceneGeoms()` in `window.__tf` (no behaviour change). Fix touches `actors/fauna.ts` and `world/resources.ts` outside the P1 zone — three-line `disposeOwnedGeometry(m)` calls after each `group.remove(m)`; please confirm or move to the owner.

## Tests
- `leak-test --min 10` medium: clean (before the fix: fail on geometries, buffers, heap). First fix removed most of it; a second, slower leak (resources, +0.7 geometry/s) needed a second pass.
- `leak-test --min 10 --ktx` medium: clean; textures 8.5 → 32.8 MB, plateau from ~280 s (lazy loading per visited place).
- low/high `--ktx` 4 min: no leak; textures climb to 30.6 MB while sets load.
- `check-context-loss`: passed on both paths.
- `tsc` root + client OK; `vitest` 753/753 (this branch has no B1 tests).

## What did not work / limits
- SwiftShader forces the software profile, so `?q=low|medium|high` barely changes memory; tiers cannot be told apart in CI. Per-tier numbers must come from the iPhone (`?mem=1`).
- Textures are the same set on every tier — the "low" 40 MB texture budget has no mechanism behind it yet (measured 30.6 MB on the KTX2 path, so it passes, but nothing lowers it).
- A first 2-minute smoke run looked like a leak but was only warm-up; the verdict window now follows `--warm`.

## Suggestions
1. Real-device pass: open `?mem=1` on the iPhone, play 10 min in forest and village, background/foreground the app; send the numbers.
2. Other `scene.remove` sites likely have the same pattern (`world/drops.ts` shares geometry so it is fine; `builds.ts` already handles it). Run `leak-test` after any new streamed view.
3. If a low tier must really be lighter: skip height maps and halve the largest KTX2 sets for `low` — needs the P1 zone owner's OK.
4. Add `leak-test --min 3 --ktx` to the QA push sequence (3 min).
