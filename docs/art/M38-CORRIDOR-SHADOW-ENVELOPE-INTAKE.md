# M3.8 tranche 32 — directional shadow caster envelope
Parent #932 at 9b85fbe4646cd0a860d59ddd74cac0e9abcad716. WORLD M1d #906 immutable merge 939c391d9763337245ef592cca4b5871f2644520. M3.7 #853 owns lighting, not ART terrain. No runtime changes.

## Actual model and evidence
Godot pilot world.gd uses directional rotation (-50,-35,0), 90m directional shadow distance, and shadows disabled for coarse terrain levels. Model receiver is the camera frustum truncated at 90m view-depth, with a 2m envelope margin; this is a diagnostic assumption, NOT a claim about Godot cascade semantics. Project its eight corners perpendicular to the direction toward the light, construct convex hull, extrude toward the light; reject a terrain AABB only if outside a supporting plane. This permits conservative false positives. It covers potential receivers in the model volume, not verified native shadow samples. No moon, point lights, dynamic objects, shadow atlas, filtering, or occlusion model. Pinned M3.7 day/sunset directions reused from existing sampler, not a second light or clock.

Two terrain partitions x three light directions x three existing M1d spots x 36 headings = 648 combinations.
| Block | Light | Mean candidate triangles | Mean off-camera candidate triangles | Poses with off-camera candidates /108 |
|---|---|---:|---:|---:|
| 60m | pilot | 14,704 | 2,235 | 105 |
| 60m | day | 13,397 | 1,592 | 92 |
| 60m | sunset | 18,808 | 4,705 | 108 |
| 100m | pilot | 21,601 | 2,631 | 74 |
| 100m | day | 20,039 | 1,813 | 63 |
| 100m | sunset | 26,221 | 5,605 | 101 |

All-terrain static reference 63,792 triangles. At 60m sunset, up to 11,484 candidate triangles outside the main camera frustum; at 100m sunset up to 17,036. They are potential casters, not proven visible shadows. Do NOT equate these estimates with actual shadow-pass savings or switch cast_shadow by camera visibility.
11,664 canonical checks (including original and extruded receiver corners) + 8,009 synthetic checks executed in V8 with import/assertion adapters. Synthetic fixture tests 4 directions and ray points/boxes with known receiver intersections. Node test authored, not run in Node.

## Handoff
- WORLD/PERF: retain engine-owned shadow culling; compare 60m/100m terrain partitions in real engine with same camera and lighting. Record per-pass/cascade costs if exposed, otherwise total draws/primitives and GPU timings; no estimates masquerading as results.
- QA F: capture sunset turns, offscreen hill shadows, river banks and baseline restore. Do not change shadow policy only in candidate for water-only comparison.
- M3.7: retain existing lighting authority and verify current preset directions/ranges. Do not create a new governor or duplicate shader clock.
- LEAD: append intake once. No native compile, Metal, actual candidate capture, WD-4, runtime edits or deployment. Godot unavailable in local ART environment.
