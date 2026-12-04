# REPLY P2 audit (read-only) — performance / release hardening | Claude-B | 2026-12-04

**Status: IN REVIEW (audit + 1 bug fix on my own P1 code + 2 new checks).** Base: `origin/main` `d2f6e37` + `P1-all-on-53ad485.zip` (now 8 patches, see Archive). All numbers are SwiftShader / headless Chromium at 956x440: draw calls and triangles are real, frame times and timings are NOT a phone. No physical-device result is claimed.

## Archive for review
- `P1-all-on-53ad485.zip`, SHA256 of the first version `9ff0308141a0059bc633c4d456c24b7e8de9a8a38e5c6a5be73d9f07e5dae20b` (7 patches); the 8th patch below supersedes it — use the zip whose SHA256 is in my chat message.
- Applies on `d2f6e37` with `git am --3way` in file order; the 7 are P1 stage 1 follow-up, 2, 3, 4 and two coord files; the 8th is the SW fix below.

## P2.1 Load, cold/warm, bytes (Fast 4G throttled Pages-like server, `scripts/measure-load.mjs`)
| | cold playable | warm playable | bytes at playable | build |
|---|---|---|---|---|
| main without P1 (1 run) | 6833 ms | 3512 ms | 4.93 MB / 107 req | 50 MB |
| main + P1 (median of 3) | 5256 ms (5198–5307) | 2051 ms (2033–2859) | 3.33 MB / 107 req | 25 MB |
Cold −23 %, warm −42 %, bytes at playable −32 %, build −50 %. Warm reaches the ≤ 2 s goal on current main (2.05 s median; first run 2.86 s is the one that installs the worker).

## P2.2 Draw calls / triangles at 956x440 (`bench.mjs`, `perf-offenders.cjs`, medium, main + P1)
- Bench: low ≤ 131 calls / 278k tris, **medium ≤ 156 calls / 517k tris (over the 150-call budget)**, high ≤ 144 / 776k.
- Per spot (calls / tris): camp 123 / 359k, forest 123 / 192k, lake 115 / 162k, village 113 / 166k, hill 134 / 307k. The boss arena is not in the bench spots — not measured.
- **Top offenders (medium):**
  1. `char-jacqueline-ai` (AI companion rig): 16–23 calls, 66–85k tris, present at 4 of 5 spots. Owner: actors/appearance (ChatGPT T-13 / Grok creator). Merge static parts (`mergeStatic`), LOD above ~25 m.
  2. `char-adam`: 18 calls, 47k tris at camp/hill. Same owner/fix.
  3. `g6-village-life` extras: 35 calls, 128 meshes at forest (Grok T-5). Merge each extra's static meshes, cap extras by call budget not only density.
  4. Fauna groups (unnamed `Group`): 34–36 calls, 60+ meshes at lake/village (`actors/fauna.ts`, WORLD/ITEMS none — fauna owner). Merge per-animal, drop beyond FAUNA_MESH_BUDGET earlier.
  5. `trees` 64k tris at forest and `undergrowth` 33–46k tris at camp/hill (render/trees, grass LOD; owner WORLD W6 terrain streaming).
  Also `char-hero-adult` 14 calls / 11.6k tris everywhere (the player; low priority).

## P2.3 Long traversal, cache growth, context loss
- `scripts/leak-test.mjs` (in the P1 archive): 10 min teleport tour, KTX2 path — clean after my fix (textures plateau 32.8 MB, buffers 5.4–6.1 MB, heap flat). Before the fix: ~1300 orphan geometries in 5 min (fauna/resource views removed without dispose).
- On main + P1 (6 min): orphan geometries 0.
- `scripts/check-context-loss.mjs`: lose → restore → sim continues, no errors, default and `ktx=1`.
- Open: boss arenas, dungeons, the v2 world (`?world=2`) and cave/dungeon rooms are not in the tour; they stream different views.

## P2.4 Regression tests (item 3 and 5 are implemented: `scripts/check-budgets.mjs`, new isolated file, no hooks; the rest proposed)
`node scripts/check-budgets.mjs [dist]` — main + P1: total 23.18 MB, shell 2.83, game 15.41, 46 GLB all meshopt with float POSITION/UV, no .wav; fails on an uncompressed GLB (tested). Limits are P1 + ~10 %. Needs Lead approval to live in `scripts/`.
1. `measure-load` budget gate in CI: fail when playable > 6 s cold / > 2.5 s warm on Fast 4G (SwiftShader) or bytes at playable > 3.6 MB.
2. Calls/tris gate from `bench.mjs`: fail above 150 calls / 1.3 M tris on `high`, report medium.
3. Build-size gate from `precache.json`: total and per-group (shell 2.6 MB, game 15.4 MB).
4. `leak-test --min 3 --ktx` in the push sequence.
5. GLB check: every `.glb` in `dist` must be meshopt-compressed and positions/UVs unquantized (the boxProject/merge contract).

## P2.5 Offline / update / reconnect matrix
| Case | Result on main + P1 |
|---|---|
| first visit, SW installs, 516/516 files cached | pass (21 s) |
| offline start, far KTX2/GLB from cache | pass (6/6 requests 200 from cache) |
| deploy 2 (renamed chunks), plaque → Update → new worker | pass, 7 files / 0.99 MB downloaded, 516/516 in new cache |
| player data across the update | pass — `check-offline` seeds markers in IndexedDB (`trail-frontier/saves`) and localStorage before the update and reads them back after; the real autosave is still there. (Marker test, not a real old-version save fixture.) |
| reconnect after offline with a stale tab | not tested |

## Bug found by this audit (fixed in the 8th patch)
On current main `registerServiceWorker` runs after the `load` event, so my `window.addEventListener('load', …)` never fired and **the worker was never registered** (no offline, no update plaque). Fix: `afterLoad()` runs immediately when `document.readyState === 'complete'`. Also `check-offline.mjs` simulated a deploy by renaming only one chunk; Vite cascades hashes to importers, so the simulation was wrong once the sha moved to a shared chunk — now cascading. Test: check-offline green (above).

## Patches by owner
- Claude-B (mine): the 8 P1 patches. No edits to other lanes.
- Requests for others (nothing edited): items 1–5 of P2.2 to their owners; budget gates P2.4 need Lead approval for new files under `scripts/` + `docs/load/`.

## Suggestions
1. Lead: apply the P1 archive first — it halves the build and fixes the leak; without the 8th patch the service worker is dead on current main.
2. Companion rigs (Jacqueline/Adam) are the single biggest call/tri cost; a merged static body would take ~10–15 calls off medium and bring it under 150.
3. Add the boss arena and `?world=2` spots to `pickSpots` so budgets cover them.
4. Real-phone pass for P1: `?mem=1`, 10 min forest/village, background/foreground, airplane-mode start from the Home Screen.
5. Approve P2 = performance gates and P3 = PWA/device release QA, and name the write zone (`scripts/perf-*`, `docs/load/`).
