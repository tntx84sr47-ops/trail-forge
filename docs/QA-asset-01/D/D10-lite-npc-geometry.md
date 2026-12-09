# QA-D D10 — lightweight NPC geometry and indexing experiment
Pinned main 5770891690a2d2edc3bebccd21eb23474b52f3d7. Source client/src/render/gfx/villager-lite-data.mjs blob 7fc78daca8ca11e7e2fcbdca655f8e3d61c9b22f; adapter villager-lite.ts blob 762fad28684e06f74187401d61cad13275f11917. Exact generator executed in V8 (export declaration removed only). Independent scan, not author's test function. No actual Three renderer, Godot, hardware or Node CLI run.

## Population census
Seeds 0..31 x 14 professions x 3 bodies (adult, child, elder): 1,344 generated variants, 1,291,968 triangle samples (repeated geometry across seeds, not unique assets). All positions finite, no cross length <1e-10, all skin joints in range and weight sums within 1e-6. Static rest mesh only, no skin deformation/culling/visual acceptance. Range 896..1064 tris, under generator's documented 1200 budget.
| Profession | Min tris | Max tris |
|---|---:|---:|
| fish | 912 | 1016 |
| chop | 928 | 1032 |
| saw | 960 | 1064 |
| forge | 960 | 1064 |
| trade | 928 | 1032 |
| sweep | 928 | 1032 |
| carry | 960 | 1064 |
| feed_chickens | 960 | 1064 |
| feed_horse | 960 | 1064 |
| chase | 896 | 1000 |
| sit_fire | 896 | 1000 |
| weave | 928 | 1032 |
| sort_goods | 960 | 1064 |
| repair_cart | 960 | 1064 |

At upper bound, 12 lite NPCs = 12,768 visible mesh triangles (6.384% of 200k phone ceiling), 24 = 25,536 (12.768%). The prototype has one mesh/material each and no shadow casting, but these are nominal entries, not measured draws or approved count. Cannot replace hero or near NPC without matched visual/animation review.

## D-23 P2: exact-attribute indexing opportunity
Current adapter builds nonindexed geometry; position/normal/color float32 vec3 + uint16 vec4 joints + float32 vec4 weights = 60 B per vertex. Compute each face unit normal independently, round positions/normals/colors to float32 and deduplicate by full tuple incl skin joint/weight. Estimate new buffer size as unique vertex count * 60 + uint16 index per original vertex. All variants small enough for uint16. This is a numerical estimate using our calculated flat normals, not tested against actual Three computeVertexNormals or a generated indexed artifact. Keep sharp normal splits and per-bone identity; never merge by position alone.

Across generated samples: 232,554,240 B raw -> 192,096,528 B estimated indexed (-17.397% weighted), individual savings 16.25..19.286%. This sum is an experiment over samples, not resident scene memory. Largest triangle case seed0 saw adult: 1064 tris, 3192 original vertices, 2470 unique full tuples; 191,520 -> 154,584 B. Six such actors ~1.15 MB raw attribute bytes; 24 ~4.60 MB, no skeleton/material/driver overhead. No triangle-count savings; measure actual vertex fetch, CPU generation/GC and render cost before adoption.

D-24 P2: adapter intentionally disables frustum culling due animated bounds; comment assumes village host distance culls. Verify actual host integration, workload for behind-camera NPCs and conservative posed bounds before enabling frustum culling. Its dispose method explicitly removes group and disposes skeleton/geometry/material; no actual lifetime stress completed. No assertion of a leak or current in-game use.

Suggestions: ART/WORLD/LEAD consider a shared mid/far population strategy using lite mesh where visual quality supports it, profile actual draw/shadow/CPU budget, and only then decide whether indexing is worthwhile. QA-B owns pose quality; QA-F owns matched imagery; QA-D stays independent.
