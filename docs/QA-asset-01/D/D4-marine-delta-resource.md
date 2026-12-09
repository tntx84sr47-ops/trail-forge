# QA-D D4 — separately pinned MARINE delta and resource/LOD stress
Delta pin #858 head 0230a521cbc0f91b1668a5ebee1fb4349ba95670, verified again before execution. This is not the frozen parent input dfa8ba4ab6abb2e10e1e5082dcceaa7e399d1d5e. No edits to art or runtime. Exact fetched functions executed in V8, imports and export declarations replaced with local bindings. No physical device, Three renderer, Godot or Node CLI run.

## Harbor props MARINE-09
Source marine09-harbor.mjs blob 2915b41a86353c6d4aa9e4055cf7873cb95bc8f9. 14 variants. All finite, no triangle area <1e-10 m², no nonpositive face vs summed normal dot, sockets identical between levels. Min area 5.23945e-5 m².
| Asset | Near tris | Mid tris | Near bytes | Mid bytes |
|---|---:|---:|---:|---:|
| Mooring post | 984 | 312 | 129888 | 41184 |
| Fish rack | 338 | 204 | 44616 | 26928 |
| Boat cradle | 144 | 144 | 19008 | 19008 |
| Repair bench | 168 | 160 | 22176 | 21120 |
| Cargo stack | 180 | 180 | 23760 | 23760 |
| Shore shelter | 264 | 192 | 34848 | 25344 |
| Net drying | 372 | 192 | 49104 | 25344 |
Boat cradle/cargo stack unchanged triangle count, no reason to maintain two resident buffers if byte-identical (not tested for byte equality). No collision/layout validation.

## Running rig MARINE-15
Inputs marine15-rig.mjs a2a600b89876481661418b25ac924c05367f79f7, marine14-rope.mjs 0f951e0a8a65c0b3cf7b8353c536ab7a086d3134, marine14-tube.mjs 75c65d554e01287be556e91f2cb844c6d80f33e6 and same-pin marine04-sailing. 270 combinations (3 kinds x 2 LOD x 3 wind [-1,0,1] x 5 trim [-1,-.5,0,.5,1] x 3 reef [0,.25,.5]); independently inspect returned hull + every generated part, not only summary fields. Zero recipe failure, nonfinite triangle, degenerate or nonpositive face-vs-summed-normal witness. Triangle totals per combination constant within each kind/LOD:
| Vessel | Near complete rig | Mid complete rig | Cases per LOD |
|---|---:|---:|---:|
| Sloop | 4704 | 1412 | 45 |
| Schooner | 5656 | 1688 | 45 |
| Brig | 7272 | 2088 | 45 |
1,026,900 triangle samples across 270 combinations, not separate authored models or actual GPU calls. D-10 P1: brig delta now 7272 near vs original 6184 frozen hull+cloth; budget review must use current complete rig, not older hull+cloth. No claim of dynamic rope or sailor collision, forces, animation quality or rendering.

## Independent indexing and churn stress (MARINE-08)
Source marine08-presentation.mjs blob 605423aa268755ca2f8f98b30fb8cc98a2376249. Reconstruct every indexed position, normal and color float32 component against original triangle soup, zero mismatches on six geometries. The renderer uses no UV in this prototype; raw baseline below excludes UV too.
| Geometry | Raw vertices | Indexed vertices | Raw bytes | Indexed bytes |
|---|---:|---:|---:|---:|
| Rowboat near | 5652 | 5288 | 203472 | 201672 |
| Rowboat mid | 1836 | 1616 | 66096 | 61848 |
| Ferry near | 4758 | 3532 | 171288 | 136668 |
| Ferry mid | 2130 | 1504 | 76680 | 58404 |
| Oar near | 576 | 460 | 20736 | 17712 |
| Oar mid | 288 | 244 | 10368 | 9360 |
Five resident prototype geometries (four hull variants + shared mid oar) sum 467952 bytes, versus 527904 raw bytes without UV, ~11.36% reduction; actual GPU overhead, textures, instance buffers and JS allocation excluded. Near oar not used by adapter. UV omitted deliberately for current vertex-color material, later texture use must include UV in dedup key.

LOD: 3600 sequential calls per quality (7200 total): start 1200 at threshold-1, 1200 at threshold+2 + .99*sin(i), 1200 at threshold+5. Both mobile (12m) and high (24m) profiles switch exactly twice, at samples 0 and 2400; no churn inside hysteresis band. PASS synthetic input only.

600 sequential frames cycling 0,40,120 boats, duplicate first ID appended when nonempty. Both types and near/mid distances. Max cache 120, max oars 240, max estimated draws 5 (four body groups + one oar group), zero duplicate count or empty-cache failure; after reset cache 0. Total 32,000 valid boat-frame records. This is model-side caching, not GPU resource lifetime, and no actual renderer draw measured.

D-11 P1 resource high-water: static inspection of client/src/render/gfx/marine08-view.mjs: ensure() doubles capacity, hides/sets count=0 when group empty, but does not shrink/release retained InstancedMesh until growth replacement or dispose(). This is intentional high-water retention, not demonstrated leak. 64 bytes per instance matrix alone: hypothetical all four body buckets each grow to 128 at different times + oars 256 -> 49,152 B retained matrix capacity at empty scene; actual buffer alignment/driver overhead not measured. Add bounded shrink/eviction only if measured memory warrants, avoid per-frame churn. computeBoundingSphere called for visible groups every update; measure CPU overhead with native/cross-engine equivalents. 
D-12 P1 materials integration: indexMarineMesh key omits UV, renderer sets no UV attribute; not a defect for current vertex-only lab, a blocker for blindly adding UV textures to this adapter. Add UV-aware dedup and a regression before shared PBR integration, QA-C coordinates appearance.

Suggestions:
1. ART/WORLD route complete-rig costs to current budget; no new P0 found in scoped numeric scan.
2. WORLD/LEAD profile actual GPU memory, batch high-water and bounding sphere CPU cost in scene; preserve current single instanced oar draw.
3. QA-F consume only numeric evidence, not final acceptance.
4. Keep future marine delta separate from frozen baseline; later work is not silently credited as frozen PASS.
