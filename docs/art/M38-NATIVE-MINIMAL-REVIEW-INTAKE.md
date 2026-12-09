# M38-NATIVE-03F — minimal native review source snapshot
Claim #941. Source stack #959 at efb96342a76fb2608f18501eb6f4ce1001239270. Main base f4b819bd3fb4d0a89e996888b25f3b374a146bd7. Exact dependency snapshot commit ed1e66e872179fb32acb87c0fdad908c45f2651a. Review only, not a competing production branch or merge request.

## Why this branch exists
Compared the source stack to pinned main: 226 commits ahead, 75 behind, 182 ART paths, zero observed path overlaps with 180 main changes since merge base. Root PR #851 still reports nonmergeable. The minimal branch copies 30 exact existing Git blobs, all under data/art-qa/m38/, without touching existing files. Git compare confirmed one commit, 30 additions, zero modifications/deletions, no other paths. All 30 blob IDs independently fetched and matched to source #959. This note is an additional ART-only file. Do not merge this duplicate review snapshot; LEAD owns eventual production consolidation.

## Compatible WORLD source at pinned main
- godot/data/golden-v2-s42.json: d28b8cad21229e87efb2e105cddf26d620e64cb3
- godot/data/golden-height-v2-s42.bin: 3cb0be5ad53dcec208b1960348be7dab486a920e
- data/world-map.json: 566090decf33fca3904b9d5405588c851125fda9
- godot/scripts/world.gd: 944aa8190461e4a8ff09756ba145f922684d343e
- godot/scripts/bench.gd: 867f4607bff9d4efadff8abe813384dc5a6b4f7c
- godot/project.godot: 0e26c6a8cfb367844e3c111c8efe64b21f54f228

WORLD inputs, camera and engine settings match M1d reviewed pins. This is source compatibility, not native runtime acceptance.

## Existing export sequence (from pinned review checkout)
Set NEW to a fresh output directory outside the checkout and create only its parent, then use existing scripts:
```sh
node data/art-qa/m38/verify-compact-native-receipt.test.mjs
node data/art-qa/m38/export-spatial-scene-package.mjs "$PWD" "$NEW/scene" 100 100
node data/art-qa/m38/export-combined-native-payload.mjs "$NEW/scene" "$NEW/expanded.json"
node data/art-qa/m38/export-compact-native-payload.mjs "$NEW/expanded.json" "$NEW/compact"
```
Expected 42 blocks (25 terrain, 17 water), 82,594 triangles, 2,700,820 compact binary bytes. For 60/60 use fresh directories, 114 blocks and 2,803,056 binary bytes. QA independently validates glTF and source provenance; approved manifest digest must be obtained through trusted review, not a hash taken from an untrusted bundle. Then:
```sh
node data/art-qa/m38/verify-compact-native-receipt.mjs "$NEW/compact" "$NEW/expanded.json" "$APPROVED_MANIFEST_SHA256"
```
Pass the verified source, manifest digest, counts and bytes to stage_compact(). No new QA framework. Commands not executed in this checkout here.

## WORLD integration contract
Copy only reviewed adjacent native/ files into a separate Godot review worktree within res://; this snapshot intentionally does not modify godot/**. Use explicit direct-child MeshInstance3D references collected at the existing _build_terrain and _build_water/_build_rivers creation sites, never broad scene-tree matching. _build_terrain creates every LOD variant and uses visibility_range_begin/end, not a per-frame visible toggle. Include all original terrain variants (25 if --nolod, 75 if default three levels) in the legacy list; exclude the HeightMapShape3D/StaticBody3D, trees, rocks and buildings. Legacy water lists include the exact original lake/river visuals only. Retain all collision and player data. Ensure host identity transforms, same camera/backend, and existing M3.7 light/time authority. Terrain shadows are explicit host policy; record it and keep fixed during water-only comparison. No guessed renderer acceptance.

Host stages expanded or compact package, verifies native ArrayMesh bounds, vertex colors, normals, UV/UV2, CUSTOM0 RGBA8 and clockwise indices under existing QA E, then selects terrain-only, static water, verified dynamic water and restored baseline under QA F. No dynamic state activation until actual shader GPU compilation and native channels verified. Capture on actual engine, preserve raw logs and media; use matched device and renderer. No extra transparent overlay. Host retains controller until restore. On any failed stage, do not change baseline. On teardown restore before freeing original nodes.

## Remaining gates
No native compile, actual Godot image, Metal, device performance, WD-4 or production merge. QA E/F latest replies do not contain M3.8 native evidence; 03E appearance edits await actual frames. 03F independent packaging done, final acceptance/consolidation remains LEAD. Suggest prioritize this isolated exact-source review checkout as one small native trial instead of extending offline tests. Original ART source stack remains authoritative; no change to task ownership.
