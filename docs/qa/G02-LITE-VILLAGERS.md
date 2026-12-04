# G02 / T31B: light village rig vs baseline extras (Grok, 2026-12-04)

Candidate: `cc7f8109` (`villager-lite*.{ts,mjs}`), not merged. Hook: `?litevillagers=1` in `client/src/wire.ts` (loads the rig through `import.meta.glob`, which is empty when the files are not on the branch, so main keeps the baseline) and `client/src/wire-village.ts` (`ctx.lite` factory: 1 call per extra, cap 8, ceiling 135 kept).
Reproduce: `git checkout cc7f8109dc3c69fea6f49b576dae1ab4dd2fa188 -- client/src/render/gfx/villager-lite* ` then `npx playwright test tests/e2e/g02-lite-villagers.spec.ts --workers=1` (dev server `TF_TEST=1 npx vite --port 4851`). Raw rows: `docs/qa/g02-lite-{base,lite}.json`.

Setup: 956x440, quality low, day (0.4), clear, same player spot (village centre +9,+9) and yaw, SwiftShader (CPU).

| village | mode | extras shown | extras draw calls (scene toggle) | extras tris | whole-frame calls |
|---|---|---|---|---|---|
| lakeside | baseline | 2 | 23 | 4 408 | 102 |
| lakeside | lite | 2 | 2 | 2 024 | 81 |
| ridge | baseline | 3 | 38 | 6 644 | 128 |
| ridge | lite | 3 | 3 | 2 952 | 93 |
| forest | baseline | 0 | 0 | 0 | 133 |
| forest | lite | 0-3 (varies) | 0-3 | 0-2 920 | 135-136 |

Findings
- Measured with `renderer.info`: lite = exactly 1 call per visible extra (baseline ~11.5-12.7). Triangles per extra about 1 000 vs 2 200.
- The number of extras on screen is decided by G6 density and distance (2-3 here), not by the call budget; the cap of 8 only matters in dense villages at midday.
- Forest village: the frame is already 133-136 calls without extras, so the 135 ceiling hides baseline extras entirely. That is a world cost (not the extras) and a G17 offender.
- Dispose: leave the village and return 3 times, `g6-village-life` keeps 8 children in both modes (no growth). GPU resource counters were not isolated; only the child count is proven.
- Frame time p50/p95 are SwiftShader numbers (180-286 ms/frame), equal within noise between modes, and mean nothing for a phone GPU. Heap 42.6 MB baseline vs 45.2 MB lite (JS heap, one sample each, includes the lazily loaded rig).
- Visual (956x440 close-ups `docs/shots/g02-lite-*-closeup-*`): lite figure is a faceted olive-clothed adult with raised arms for the job; no floating feet or obvious knee/elbow gaps in these two views. NOT verified: every job prop and every pose, child/elder bodies in the village, night/rain, a real phone.
- The Trailhand intro dialog stays open in these shots (the Skip click used by the spec does not dismiss it); it hides part of the scene.
