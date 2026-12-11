# W2-10 — combined Golden Scene and existing rock material diagnostic
Previous checkpoint d76b286ff9978e23c58619f7471cb8995a6db86c. W1 existing runner, ART material adoption, WORLD/LEAD production, QA-F visual verdict, W2-04 device batch. No parallel exporter or material system.

## Actual completed CI
Run 48685139859 at 50345d6f61a39bc8b408dfc02ca8d4bb3520bd8a, all five jobs success, prop job 149646219061. Combined 6 day/night cases, 54 PNGs, 4650 checks, 0 failures; 331 prop meshes, 330 original colliders; actual native material fixture 6816 checks/0 plus three per-spot material probes 1828 checks each/0. Scope is isolated Godot 4.5.1 official f62fdbde1 software Mesa llvmpipe/OpenGL, 640x360, not hardware or production. Actual #1021 clamped rock A/B no effect, independently verified all 9 original/corrected images pixel-exact. No new Godot execution by W2.

## Independent actual archive
Downloaded 16474560762 ZIP, SHA256 026fc1ff15203e74da0c8e1755c3c0e50f53304d26f9272fb0dfe178a75ff548, matches API, CRC clean. Python Pillow/NumPy opened all 54 combined PNGs, verified 60 report references (54 unique) and all 18 material image hashes. All 18 combined layer rollbacks exactly 0 changed RGB pixels, six prop effect counts match raw logs.
| spot/hour | prop changed | prop restore | M38 restore | M37 restore |
|---|---:|---:|---:|---:|
| camp 12 |120616|0|0|0|
| camp 23 |120786|0|0|0|
| river 12 |2433|0|0|0|
| river 23 |2429|0|0|0|
| market 12 |40102|0|0|0|
| market 23 |42415|0|0|0|
All six combined lighting reports retain local_lights=0; not a finished visual scene. Existing 82594 terrain/water +291569 prop triangles =374163 instanced triangles in these layers, not visible GPU triangles.

## NEW independent material image metrics
Existing web texture/normal maps applied on all 228 rocks; actual camp 3508 changed pixels in both maps-only and approximate recipe, exactly same changed-pixel masks. Map/recipe differ on3496 pixels. No other pixels changed. All 3 material restores exactly zero differences. River/market 0 changed pixels for both variants. Descriptive near-white definition min RGB>220 and max-min<20 (not art pass threshold).
| camp measurement | original | maps-only | approximate full recipe |
|---|---:|---:|---:|
| whole image near-white pixels |2700|95|95|
| same changed-pixel mask near-white |2605|0|0|
| masked mean encoded RGB |230.95/237.92/234.75|146.22/134.70/119.89|134.12/131.43/122.12|
| masked mean Rec709 encoded luma |236.209|136.082|131.326|
| full frame RGB MAE vs original |0|1.536798|1.603556|
96.48% reduction in near-white pixels in camp frame, visually confirmed brown-gray rocks with surface detail rather than white polygons. Both versions markedly better for this isolated rock issue. Do not prefer one based solely on darker pixels. Whole scene still low-poly. Source material A/B runs on original pilot water/terrain/light, separate from combined M37/M38+props capture; don't claim combined textured rocks already rendered. 

## NEW visibility diagnosis: why 0 changes at river/market
Decoded actual corrected glTF vertex POSITION accessors, recursively applied hierarchy matrices/TRS; projected 228 rock meshes using actual fixed camera basis/position from combined report, vertical FOV60, 640x360. Discarded meshes straddling near plane rather than approximating clipping; screen-clipped rectangles of remaining projected vertices, no depth test, not actual silhouette or rendered visibility. Camp 76 projected rectangles; river and market zero. All 228 rock anchor X between -73.02 and76.20; Z -95 to192.97. Nearest horizontal rock anchor to river camera 161.684m (rock_211, x76.2 z-17.99); market229.806m (same). Camp nearest rock_1 at12.498m, rock_0 at12.648m, rock_16 at13.383m. Thus zero response at far fixed cameras is consistent with existing roster and view, not evidence material binding failure. Camp changed-mask bounding rectangle x0..483/y176..241; projected large rock_1 bbox x541..589/y235..269, likely occluded by foreground tree, not proven by non-depth projection. For next material acceptance use same fixed camp pose plus additional existing-rock close-up (rock_0/rock_1/rock_16) chosen by existing camera owner, preserve gameplay anchors and physics. Need actual near-bank rocks/vegetation per approved WORLD placements, not invent objects solely to make zero-effect test nonzero. River/market remaining white pixels likely other materials; no attribution without object masks.

## Next #363
Recommend ART/QA-F review actual camp texture comparison, use existing shared cached rock material recipe and exact pinned maps, preserve corrected GLB and geometry. W1 can incorporate approved material override into existing combined capture (no competing pipeline), then focus existing ground/tree/village material parity and local lights. WORLD/LEAD adopt validated technical hooks through existing owner review; existing W2-04 only grouped physical device test after meaningful batch. No visual acceptance, Metal, GPU perf, runtime/main/CI/deploy edits. Docs-only receipt, rollback omit file.
Logs https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48685139859/job/149646219061 ; artifact https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48685139859/artifacts/16474560762 .
