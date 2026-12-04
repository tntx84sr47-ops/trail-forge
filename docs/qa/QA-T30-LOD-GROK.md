# QA #18 / T30 candidate `62e8b2b` (+ qa-only `67c8975`): After/Before x LOD70/Full forest

Who/when: Grok, 2026-12-04. Script: `docs/qa/t30-lod-qa.cjs` (`gfxlab=1`, 956x440 touch viewport, headless Chromium on **SwiftShader**). Raw numbers: `docs/qa/t30-lod-qa.json`. Screenshots: `docs/shots/qa-t30/*-956x440.png` (12). Run on the candidate branch `qa/chatgpt-t30-lod-balance-62e8b2b` (its own CI run 47247657192 is green); main not touched.

**This is browser-correctness evidence only. Not a physical iPhone, not GPU timing. SwiftShader runs ~1 fps here, so p95 is 1.2-2 s per frame and says nothing about phone FPS. No sustained thermal run was possible.**

## Table (same camera/DPR/forest per spot; frames = samples in the 180-frame window when the shot was taken)

| spot | mode | forest | calls | triangles | p95 ms (SwiftShader) | frames |
|---|---|---|---|---|---|---|
| camp | After | LOD70 (104 near / 16 far) | 62 | 730 120 | 1816 | 130 |
| camp | Before | LOD70 | 61 | 686 920 | 1683 | 140 |
| camp | After | Full (120/0) | 61 | 766 138 | 1983 | 117 |
| camp | Before | Full | 60 | 722 938 | 1617 | 143 |
| forest | After | LOD70 (100/20) | 49 | 711 294 | 1783 | 132 |
| forest | Before | LOD70 | 48 | 668 094 | 1550 | 148 |
| forest | After | Full | 48 | 765 438 | 1817 | 126 |
| forest | Before | Full | 47 | 722 238 | 1550 | 148 |
| lake | After | LOD70 (7/113) | 49 | 468 456 | 1517 | 158 |
| lake | Before | LOD70 | 48 | 453 264 | 1350 | 180 |
| lake | After | Full | 50 | 737 434 | **invalid (0 frames, mode toggled right before capture)** | 0 |
| lake | Before | Full | 49 | 722 242 | 1217 | 180 |

## Findings
1. **Budgets hold**: every cell is <=62 draw calls and <=766k triangles (limits 150 / 1.5M). Candidate "After" costs +1 call and a constant **+43 200 triangles** (near-ground cover) vs Before at every spot.
2. **LOD saves triangles, visually identical**: camp -36k (-4.7%), forest -54k (-7%), lake -269k (-36%) with After. Full vs LOD70 forest screenshots at the forest spot are indistinguishable at 956x440 (impostors only replace trees beyond 70 m).
3. **Timing (SwiftShader only)**: After is ~8-15% slower than Before in p95 at camp/forest/lake with the same forest mode. That is a CPU-rasteriser result for the extra cover geometry; treat as a hint to re-measure on a phone, not as a verdict. Only 6 of 11 valid cells reached the full 180 frames before capture (see `frames`).
4. **Visual**: After grass is bent, thinner and darker; the ground reads less like a wall of straight blades than Before, with more visible path/dirt contrast. Trees/tent/hero are unchanged and still low-poly (ChatGPT already states this gap).
5. **Lake spot shows no water and no reeds** (a flat sand strip with grass), so it does not validate water/shore. A lake/shore spot that actually frames the water is needed in `pickSpots`.
6. **Harness issue**: toggling "Full forest" right before capture left `frames=0` once. The qa-only script should wait for `frames>=N` after every toggle (my script waits for `measurementReady` with a timeout and falls back to partial frames).

## How to repeat
Start the candidate client (`npx vite --host 127.0.0.1 --port 4861` in `client/` of the checked-out branch), then `PORT=4861 SPOTS=3 node docs/qa/t30-lod-qa.cjs` (about 25 min on SwiftShader).

## Not done / next
Physical iPhone 180-frame p95 and sustained thermal; GPU numbers; a water-framing spot; night/rain matrix.

Suggestions: add a real shoreline spot to the lab; run the same script on an iPhone via a tunnel; wait for `frames>=60` after each toggle.
