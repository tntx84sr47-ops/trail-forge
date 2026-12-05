# W6: world v2 terrain, graded mesh (T-36)

Raw numbers: `world2-w6-956x440.json`, from `node scripts/bench-w6.mjs` on the production build (`npm run build`).
"Uniform" is the old grid, still reachable with `?terrain=uniform`, in the same build.
Renderer: SwiftShader in headless Chromium.
- GL memory is exact: it is the allocations the game requests (`?mem`).
- Times are CPU-bound. Only the graded-vs-uniform difference on the same machine means something.

## What changed

The v2 ground used to be one uniform grid over 2.2 km: 130k vertices on high, 6.1 m apart, with the same density next to you and 1 km away. Now it is one graded grid around the camera:

| tier | vertices (old → new) | near spacing (old → new) |
|---|---|---|
| high | 130,321 → 58,081 | 6.1 m → 4 m |
| medium | 58,081 → 47,089 | 9.2 m → 4 m |
| low | 25,921 → 15,129 | 13.8 m → 8 m |

How it works:
- Rows are 4 m apart next to you, then 8, 16 and 32 m with distance.
- It is still **one mesh, so one draw call, and it cannot crack** (there are no separate LOD meshes with borders).
- Every vertex sits on a fixed world lattice, so near ground never swims.
- When you move more than one coarse step, a worker builds the next grid (11 ms on low with a 93 % sample cache, 55 ms on high). The page blends it in over 0.6 s (largest blended height change measured: 3.9 m), so nothing pops.
- The page-side work is at most 2.1 ms per frame on low and 5.7 ms on high, so walking never waits for the terrain.
- Vertex data shrinks from 56 to 38 bytes per vertex: int8 normals, uint8 splat weights, uint16 indices.

## Before / after

| | uniform | graded | change |
|---|---|---|---|
| boot to first game frame (default tier, median of 3) | 4.7 s | 4.0 s | **−15 %** |
| terrain build at load | (130k vertices, not timed separately) | 0.3 s | |
| peak GPU memory, high (texture + buffer + renderbuffer, 5 spots) | 140.9 MB | 134.1 MB | −4.8 % |
| peak GPU memory, medium | 121.5 MB | 120.0 MB | −1.2 % |
| peak GPU memory, low | 70.8 MB | 69.8 MB | −1.4 % |
| peak triangles, high | 938k | 805k | −14 % |
| draw calls | same | same | terrain is still 1 call |

Visual check, viewed:
- `docs/shots/world2-w6-river-{graded,uniform}-high.png`: the ridge river `ridge_run` (5 m wide) is one continuous stream on the graded mesh. The old grid smoothed most of its channel away and showed separate pools.
- `world2-w6-view-{graded,uniform}.png`: the low tier at the same spot. There 8 m rows still catch only parts of the river.

## Frame times on a run (added 2026-12-05)

`scripts/bench-w6.mjs` part 3 runs for 40 s at 6 m/s, one step per rendered frame with real dt, on the default tier (high under SwiftShader). It records every frame time:

| | frames | p50 | p95 | p99 | max | terrain rebuilds | terrain page-side max |
|---|---|---|---|---|---|---|---|
| uniform | 65 | 583 ms | 733 ms | 783 ms | 783 ms | n/a | n/a |
| graded | 77 | 500 ms | **633 ms** | 733 ms | 733 ms | 4 | 7.7 ms |

These are SwiftShader numbers: every frame is software rendered (~2 fps), so absolute values say nothing about an iPhone. Same build, same machine:
- The graded mesh renders frames 14 % faster at p50 and p95.
- Rebuilds add no visible spike: the worst page-side terrain step is 7.7 ms inside a 500+ ms frame.

A real hitch p95 needs a device run. The `?terrain=uniform` switch makes that an A/B on the phone itself.

## Honest limits

- **The W6 target "peak GPU memory −25 %" is not reached by terrain work.** The terrain was only about 10 MB of 141 MB.
- The rest is textures and render targets outside the WORLD lane:
  - 2048² sun shadow map (16.8 MB, `render/sky.ts`)
  - a 2048² RGBA8 target (16.8 MB, impostor atlas or post)
  - five 956×440 RGBA16F post buffers plus the bloom chain (~22 MB)
- Proposals for their owners are in `coord/HANDOFF.md`. A 1024 shadow on medium, a 1024 atlas and RGBA8 or half-res post buffers would together save about 35 MB, or 25 %.
- SwiftShader runs at ~3 fps, so real frame hitches can't be measured here.
- The e2e (`tests/e2e/world2-w6-terrain.spec.ts`) measures the page-side terrain time per frame instead (< 16 ms asserted; measured 2.1 ms on low).
- On an iPhone, the worker build takes roughly 2–3× desktop time. It runs off the main thread, so that only delays the refinement, not the frame.
- First playable frame is faster, not slower: less work at load.
