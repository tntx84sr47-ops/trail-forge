# MARINE-09 — shoreline environments and working harbor kit
Continuation of draft #858 from 4d0aa3134a6bcdadb32f1b3d2fc8dce07be56dff. Main observed b249ea89834a10ea691bfc93f87b1e54d8f0651b (WORLD M1b Golden Scene). Existing canon: Moontrail Lakeside village center (335,-105), ferry_landing (62,-41), fisher_jetty (288,-88); Florida reef_pier (685,430). The coordinates are map references, NOT placement origins. Actual ferry piers are derived from terrain by shared/world/docks.ts; FERRY.moorDepth=1, boardM=9, cartReach=8, and minApart=70. Do not replace the existing pier, mooring, route, village buildings, collision, quest markers, or trading system. The repair yard is a proposed art grouping, not a new POI or profession command.

| Asset | Near triangles | Mid triangles |
|---|---:|---:|
| Mooring post and rope | 984 | 312 |
| Fish drying rack | 338 | 204 |
| Boat repair cradle | 144 | 144 |
| Repair bench and tools | 168 | 160 |
| Cargo stack | 180 | 180 |
| Shore shelter | 264 | 192 |
| Net drying frame | 372 | 192 |

Original procedural candidate geometry, ground origin, m, Y up; one opaque primitive per prop. Stable named sockets for future dressing and work motion. No simulation, loot, fish yield, repair rules, texture or animation added. Fish and rope are stylized studies; individual rope segment caps add unnecessary triangles and should be replaced with shared continuous tube or material before mass placement. Cradle rest socket not validated against boat load/fit. Shelter is decorative, not a weather-protection mechanic. Full geometry is not necessarily watertight.

## Terrain and route contract
harborLayout(type,shore,moor,probe,options) derives local +Z inland from actual shore/moor direction. Three templates: ferry-landing (cargo stack, shelter, post), fisher-jetty (fish rack, net rack, cargo stack), repair-yard (cradle, bench, shelter). Each has three approved candidates on synthetic flat dry ground. Existing pier stays unchanged. Conservative joint near/mid AABBs padded .5 m by default; preserve 6 m wide centre lane and at least .5 m inland margin. Reject overlap with accepted boxes; sample padded footprint on <=.4 m grid, reject wet/unknown ground, >.18 m height variation, supplied existing obstacle exclusion discs. Transform into world coordinates only from caller-provided anchors. Does not prove continuous terrain clearance, actual cart/horse swept path, collision, foot contact, shoreline hazard, or real POI fit. Terrain query/obstacle data must be supplied by WORLD. Reject rather than force placement; never move a canonical route. Fisher jetty and repair-yard suggestions require separately approved local shore orientation. Do not place all three templates together without a cross-template exclusion pass.

## Reproduce
```sh
node data/art-manifest/marine09-check.mjs
node data/art-manifest/marine09-export.mjs /tmp/tf-marine09
node data/art-manifest/marine09-preview.mjs /tmp/tf-marine09-preview.svg
```
14 generated-on-demand self-contained glTF files, no committed binaries. Exact fetched source and audit executed in V8 with Node assert/import adapters: 146247 numerical assertions PASS (mostly float-by-float geometry/UV checks). Includes exact float roundtrip, nondegenerate geometry, winding, UV area, LOD anchors, deterministic output, all three layouts at 36 orientations each, wet/slope/unknown/obstacle rejection. Actual Node CLI, Khronos, Godot, WebGL, terrain probe against real map, physical device and visual approval NOT run. CPU projection docs/art/marine09-harbor-preview.svg generated from actual near geometry arrays on synthetic flat ground, three individually framed sets, not game scene or a full harbor reconstruction. Existing dock/water not rendered. Not visually inspected in browser here.

## Integration / registry intake
2026-12-09 | ART ChatGPT | MARINE-09 continued #858: seven shore prop families, 14 portable exports, terrain-probed template proposals, 146247 V8 numeric checks PASS, actual geometry SVG. HOOKS none. Suggestions: P0 WORLD/LEAD use current M1b Golden Scene and actual shore probe, exclude existing obstacles and verify cart/horse swept path with renderer before any placement; P0 preserve n+2 existing boat architecture and batch stationary opaque shoreline props, no per-object lights; P1 optimize rope geometry, apply M3.4 shared materials, actual camera comparison; P1 only after review add boat repair workshop art, fishermen work animation and cargo visual states; gameplay/recipes/production economy remain ITEMS/WORLD authority. LEAD append once centrally, split/rebase draft into reviewable tranches. No main merge, runtime hook or deployment.
