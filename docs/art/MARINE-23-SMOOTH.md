# MARINE-23 — continuous hull shading and UV pilot
Continues #899 from 8c95ae8916a863e32376cd7eebd16fef24dd8e17. #899 initially mergeable true. No main, runtime hooks, authoritative state, geometry topology or fittings changes. MARINE-22 artistic gate remains open.

## Implementation
Optional angle-weighted per-position normal averaging on hull triangles only, separate inner/outer rowboat shells. Exact source positions/colors/tags/sockets retained, all other hard edges unchanged. If average deviates more than 30 degrees from source face normal, retain original face normal (first prototype exceeded 78 degrees at narrow bow; corrected). This is a conservative normal cap, not a general crease clustering method. Hull UV chart from section angle and longitudinal metres, approximate transverse reference radius, not an exact metric arclength unwrap. The grain follows longitudinal V, repeated vertices within each shell share coordinates. Per-vertex orthogonal tangent from projected longitudinal axis; handedness negative on inner shell. Hard non-hull faces keep MARINE-19 map. This does not remove geometry silhouette faceting or color banding, or guarantee no visual seams/distortion. Existing mapping default unchanged unless caller passes smooth mesh. MARINE-20 lab opt-in PBR checkbox (flat mode unaffected), reports smooth variant. No actual browser/shader run.

## Evidence
Exact fetched sources executed in V8 with Node assert/import adapters, marine23-check.mjs 63393 assertions PASS. Source topology/slots identity, normalized normals/tangents, nonzero UV area, continuous duplicate UV, hard non-hull edges, preserved material groups and lower buffer sizes. Max deviation 29.77 degrees rowboat near, 29.21 mid; ferry 10.86 near, 19.08 mid. 8144 hull corner normals changed, 136 unchanged (includes originally planar areas, not count of rejected averages). Oar unchanged.
| Mesh | Triangles | Before indexed bytes (MARINE-20) | After |
|---|---:|---:|---:|
| rowboat near | 1884 | 349736 | 175592 |
| rowboat mid | 612 | 107096 | 57816 |
| ferry near | 1610 | 250300 | 166588 |
| ferry mid | 734 | 107060 | 86068 |
| oar mid | 96 | 17088 | 17088 |
| Total | 4936 | 831280 | 503152 |

328128 bytes less (~320 KiB, 39.47%). Attribute buffer calculation, not measured GPU memory or FPS. Same six texture maps and up to nine material groups. Fewer vertices through consistent normals/UV, no extra triangles. No Node CLI, build, tsc, real shader, native or device run. Actual source array CPU depth raster with barycentric interpolated normals and approximate diffuse light, same camera/scale per vessel, docs/art/marine23-smooth-preview.svg; no PBR textures, oars, game scene or browser inspection, not artistic sign-off. Reproduce numeric checks: node data/art-manifest/marine23-check.mjs. Existing MARINE-21 runner defaults smooth unchecked; future capture add smooth comparison, after actual browser availability. 

## Next
P0 MARINE-24 refine rowlocks and cleats with recognizable shapes, explicit material tags and swept oar clearance; maintain deck envelopes and LOD. P0 real MARINE-21 build/shader/visual gate and full-resolution maps on accessible checkout; compare smooth and original via actual rendered pairs, inspect bow/transom and UV seams. P0 preserve occupant fit guard. P1 measured device performance, then decide production default. No merge/deploy. LEAD append registry once.
