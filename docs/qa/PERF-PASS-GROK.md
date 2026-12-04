# Perf pass on the main client (Grok, main @ 72aa4e9)

Method: `node scripts/bench.mjs http://127.0.0.1:4851/ docs/bench/grok-956x440-72aa4e9.json 956x440` (the G1 5-point flight, `?gpu=1&bench=1`, low/medium/high) plus `node docs/qa/perf-offenders.cjs` (one render per top-level scene child with only that child visible, medium, the five bench spots).
Screenshots (956x440, real client, intro cards still on screen): `docs/shots/perf-{camp,forest,lake}-956x440.png`.

**Not measured:** any real GPU or phone. SwiftShader runs 2-3 fps, so the `mean ms`/`p95 ms` columns in the JSON are meaningless for a phone and are NOT reported here. Draw calls and triangles come from `renderer.info` and are real. `shadows: false` in the offender run, so shadow-pass draws are not in the medium numbers.

## Budget (≤150 calls, ≤1.5M tris)

| tier | max calls | max tris | worst spot |
|---|---:|---:|---|
| low | 123 | 400k | hill |
| medium | 147 | 722k | camp (tris), hill (calls) |
| high | 150 | 1.27M | camp (tris), hill (calls) |

Medium and high are at the calls ceiling on the hill (147 / 150 of 150). Tris have headroom (1.27M of 1.5M on high at camp).

## Five worst offenders (medium, per group, same in every spot unless noted)

| # | group | calls | tris | why | fix |
|---|---|---:|---:|---|---|
| 1 | `trees` (6-7 crown/trunk instanced meshes) | 6 | 112-118k | 240 instances at about 490 tris; `frustumCulled=false` (terrain.ts ~700-710), so the whole ring around the player is drawn, about 70% of it behind the camera | split into 4-6 yaw sectors with their own bounding spheres, or set `mesh.count` from a sort by view direction; far crowns to impostors (impostors.ts exists) |
| 2 | `grass` | 1 | 112k | 28000 blades, one instanced mesh, always the full count | sector cull as above, or halve blade count beyond about 25 m |
| 3 | `char-jacqueline-ai` (stylized rig) | 16-23 | 66-85k | the companion has 16-23 draw calls and 66-85k tris, about 7x the adult hero GLB (14 calls, 11.6k tris) | LOD or the GLB hero rig for the AI companion; merge sub-meshes (23 meshes) |
| 4 | `undergrowth` (bushes, flowers, rocks, logs) | 7 | 84k | 900 instances, `frustumCulled=false` (terrain.ts ~846), constant at every spot | sector cull, lower bush tri count |
| 5 | `char-adam` | 18 | 47k | same as #3 (camp, hill) | same as #3 |

Next in line: `reeds` 3 calls / 43k tris (1600 instances, always drawn, even at camp, forest and village where there is no water in view; terrain.ts ~780-791), and unnamed village/lake prop Groups of 34-37 calls with 60-63 meshes at 6-9k tris (many small unmerged meshes: the main call cost at lake and village, merge or instance them).

About 355k of the 556k tris at camp are four ring-placed instanced groups (trees, grass, undergrowth, reeds) that are never frustum culled. At 956x440 the camera sees about 30% of the ring, so sector culling could remove roughly 200k+ tris per frame without changing what is visible (estimate, not measured).

## Caveats

- `perf-offenders.cjs` counts each group once with the camera pinned by `shotSpot`; the sum of the groups equals the total render (556081 tris at camp), so nothing is missing.
- Quality was pinned to medium with `setQuality`; the auto-quality governor could change it on a real device.
- This is the world-1 map (no `?world=2`).
- I did not change any render file (hot files and ChatGPT's T-30 renderer patches own this); everything above is a fix list for whoever owns `terrain.ts` / `main.ts`.
