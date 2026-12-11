# L4 regional preview admission: observed image and footprint diagnostic
Main eb7f5c1149c57f01d252fda420f2c4a0b332918d, merged #1256. Existing L4/NG04/WORLD ownership unchanged. Coordinator read-only geometry review, no second house kit or source hook.

Actually viewed the three committed 956x440 PNGs: OFF f66d1a52ddad0f4de6caa9419277d1d80dafc7bd, wood2a8c41d808f9bd993be11ac3f4954e0912f6013b, stone3f3a998b89ee624d6274d45ee89a0b8d31b35794. Existing original house appears richer with textured walls, window surrounds and masonry foundation; regional preview visually simplified, walls plain and roof flat color. Wood/OFF comparison obstructed by Lake country banner; stone shot clear but changing NPC position/time, not matched pixel A/B. No approval for default-on. Reuse existing textured house geometry as near-term candidate with material-aware regional treatment under L4/NG04, rather than spending another iteration on untextured box decoration. Actual high-quality architecture still required. Existing #1256 E2E verifies flag/groups per LEAD, not complete visual approval of six types.

New measurable issue: regional-village-live.ts bbf2e7d93b5c6cd9ff2c6ce410ce4fab513f9b8a claims art stays within sim circle, but scale=min(1,2r/max(w,d)) does not account for rectangle diagonal or props/roof. SOLID_R from shared/world/village-solids.ts011a0c87f66c4aa6c49810bacedcf0a03140c026 is NPC steering circle, not full player collision. Actual exact geometry e3a4ba3668f9a0a1035700a1116c9cd9851bab46 restored from source map original e7f241f258064ba00686a813d53fbd2240491933 + exact #1256 diff (first attempt missed Pal changes and hash failed, corrected and matched current SHA). Actual Node22.16 --experimental-strip-types, recovered Three r187 and RegionalMeshBuilder from pinned official Pages16471323561. Replay copies exact KIND/HALF/scale formula and checks all positions plus triangle-edge intersections with local heights .6/.9/1.5m. It does NOT execute world placement, live adapter, NPC steering, player collisions, texture/renderer or terrain, and doesn't establish actual NPC walking through walls. Repeated vertices are nonindexed mesh vertices, not unique coordinates or area.

105 variants (7 mapped solid types x5 regions x3 materials), 317304 finite position tuples. All 105 exceed circle both at some vertex and at .9m horizontal slice. Actual measured maximal local radial extent:
| type | NPC r | max any vertex | max .9m slice | excess .9m |
|---|---:|---:|---:|---:|
| house |2.30|3.6084|3.1355|.8355|
| warehouse |2.60|3.6522|3.5239|.9239|
| market |2.60|3.6522|3.5239|.9239|
| hall |3.30|4.6355|4.4727|1.1727|
| forge |1.90|3.4186|3.4186|1.5186|
| workshop |1.90|3.4186|3.4186|1.5186|
| tower |1.80|2.8474|2.2203|.4203|

These are max radial reaches, may include decorative/exterior elements even at .9m, not solid walls only. No inference that legacy house fits its circle either. A naive uniform shrink would reduce door and human scale; do not do it. L4/WORLD choose geometry footprint/actual navigation agreement, inspect actual current route and NPC steering/corner/workbench approach, preserve canonical plot anchors/material/stages, no silent expansion of simulation solids or change to player collision. Keep ?regionart=1 preview only and legacy default until actual shots, consistent LOD and route acceptance. NG04/08 focus richer geometry/texture/materials in this same seat, not another duplicate box kit.

Replay exact local Git blob16587f27ad30028fb99f2fe80e2605e3b2d8c5cb SHA256 b641671ae642ef512fe45de212c98969fb8440a984191bb52a15257103705835. JSON receipt SHA256 0cfecbd6f01ef3ebc489d9f472548bd29b027a3f68f39d95dc221986719ea9ac. To reproduce extract actual Three and regional-art-builder from prior #1255 source-map instructions, restore exact current regional-village-buildings.ts source (Git hash above), rename regional-village-current.ts and change only builder import to './regional-art-builder.ts'; place replay alongside and run node --experimental-strip-types l4-audit.mjs. No full tsc, current project rebuild, physical route test or device result. No main/merge/deploy.
