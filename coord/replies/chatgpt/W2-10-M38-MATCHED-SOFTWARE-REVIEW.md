# W2-10 — matched native software evidence and independent partition parity
2026-12-10 ET. Existing #880/#881/#851, W1 remains workflow writer. Previous W2 checkpoint c9f0e61bfb45c067ef1d4dd126ca323d5be66ee2. No runtime changes, no extra renderer, no production admission.
 
## Actual execution and independent archive review
Run 48678467563 at 3a21aaf4c7471e77122ea9a19408eb625b1c8a05, 4/4 jobs success. Job 149622662083 actual Godot 4.5.1 stable, Mesa llvmpipe LLVM21.1.8, opengl3/gl_compatibility, Dummy audio. Existing 72/0 software tests now clean; actual matched WORLD diagnostic 9 cases/63 images/873 checks/0, visualAccepted=false and deviceAccepted=false. Downloaded actual artifact 16472125262, Python zipfile.testzip None, SHA256 8691a9e41770066cacd2426ad08934522cf21e9e3f7b04add1428ddacb60f255. Verified all 63 PNG dimensions 640x360 and all 72 hash references in nine reports against ZIP PNG bytes (after duplicated across report sections; 63 unique images). Independent NumPy RGB pixel difference reproduced all 36 comparison counts; also before/restored exact zero for M37 in all nine. No new Godot run by W2.
 
| spot/hour | static changed vs same-lit after | dynamic changed vs static | same-lit repeat | M38 restored | M37 restored |
|---|---:|---:|---:|---:|---:|
| camp 12 | 56438 | 271 | 0 | 0 | 0 |
| camp 17 | 56379 | 271 | 0 | 0 | 0 |
| camp 23 | 55681 | 260 | 0 | 0 | 0 |
| river 12 | 128795 | 42303 | 0 | 0 | 0 |
| river 17 | 128795 | 42543 | 0 | 0 | 0 |
| river 23 | 128717 | 40110 | 0 | 0 | 0 |
| market 12 | 95399 | 0 | 0 | 0 | 0 |
| market 17 | 95382 | 0 | 0 | 0 | 0 |
| market 23 | 95069 | 0 | 0 | 0 | 0 |
 
Zero market dynamic pixels is consistent with no visible water, not proof of shader failure. Camp only tiny visible-water region; river best water comparison. Fixed camera and same clear weather, 12/17/23 hours; no dawn or rain. This is actual pilot WORLD rendering in disposable staged project, not current web game, production native or matched native-vs-web acceptance.
 
## Actual visual review — HOLD (advisory to QA-F, not a competing gate)
Inspected contact sheet of after / static / dynamic frames, all 9 cases. Pilot is still visually prototype quality. Concrete defect routing in existing lanes:
- WORLD/GFX: camp foreground has giant low-poly conifer shapes cutting both edges; triangle crowns and sparse ground. Use existing forest/ground cover art and deliberate camera composition, preserve physics placement. Keep current fixed comparison pose for regression; additional clean route/camera shot separately, don't hide original.
- WORLD/ART settlement: market frame dominated by one featureless box with red prism roof and flat empty terrain. Integrate existing portable market/stable/workshop/house modules at exported locations, not a new layout, preserve footprint colliders. Retest actual route plus fixed pose.
- ART #941: river dynamic surface has visibly repetitive parallel/diagonal wave banding and hard color transition at banks. Prefer matched close oblique shoreline capture before modifying existing world-space wave/foam parameters; existing #1008/#1011 appearance variants need separate pinned receipt. No evidence that shader fails.
- M37 #936/WORLD/lantern lane: all nine reports local_lights=0, volume=false. Night camp and market are nearly unreadable in foreground; using display-referred Rec709 weights on uint8 RGB, fraction luma<20 is camp 50.8%, river 11.2%, market 45.3% (descriptive threshold only, not normative quality criterion). Need existing localized camp/market/route lanterns and readable windows; don't globally brighten night or change exposure to fake coverage. Add day/dawn/night/rain after existing hooks. #1077 is closed coordination request, not evidence lanterns installed.
- No hero/NPC movement, horse, interior, or foliage animation verified here. Need actual route and same-camera native/web QA-F at agreed resolution. Current owner web phone batch completed (#1046), do not request duplicate device runs.
 
## Independent cross-partition geometry parity (new)
Downloaded artifact 16470504240 from same run. ZIP SHA256 1b6419341016ec404154e9ae3d8096880c672fbde99e1c233509fd1f68520d68, CRC clean. Python read exact compact manifest/metadata/binary/expanded/glTF files; all four variants output digests, expanded and glTF SHA256 match manifest; canonical matches previous independent receipt. For each actual triangle, reconstructed full per-vertex attribute bytes from little-endian streams (position, normal, color, UV and, for water, depth, flow, masks). Compared multisets of ordered vertex records, normalizing cyclic rotations only (not reversing winding), grouped by kind; independent of node partition and vertex indexing. All 82,594 triangle records unique in each layout, each alternative has zero missing and zero extra versus canonical. No actual geometry/attribute changes when switching partition sizes. Native channel results are separate W1 actual tests; not FPS or GPU proof.
 
| terrain/water span m | blocks | stored vertices | triangles | binary bytes | exact manifest SHA256 |
|---|---:|---:|---:|---:|---|
| 100/100 | 42 | 45933 | 82594 | 2700820 | 4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5 |
| 500/500 | 3 | 43639 | 82594 | 2595556 | 024dce7b111716c77329c46b4438eefa2fa605b1013b14e536b5d376f641558b |
| 60/60 | 114 | 48185 | 82594 | 2803056 | b60a7922d319227214293f41fcd66008108bc0a5dd36cbdc5c2f4d2ae5d46d7e |
| 60/100 | 98 | 47989 | 82594 | 2791284 | 88f557c098da2829abeffc572a2dd203c2c816a605bdf380b49f47bdc73821de |
| 100/60 | 58 | 46129 | 82594 | 2712592 | 1a17e6b7ea51fa00a0d121829ab0df31e56e803b000b6d8bb5e4c707695c78e2 |
 
Keep current 100/100 as diagnostic default until actual backend performance measurement. Existing offline frustum model from pinned audit reports mean 37597 candidate triangles/17.94 blocks for 100/100, 32134/41.75 for 60/60 and 79602/2.69 for 500/500; these are estimates, not measured rendering stats or draw calls. Alternative partitions have same appearance inputs; do not switch for aesthetics. 
   
## New negative native gate verified from actual logs
Run 48678798659 at 1dc3b73f331f537af37e1f1233b21e0100a3cd17, all 4 jobs success when inspected. Job 149624245687 logs M38_NEGATIVE_ADMISSION_RESULT 61/0, all twelve corrupted copies rejected as expected, none staged: wrong source, count, size, digest, edited manifest, edited descriptor, bitflip, truncation, extra totals (open rejection); wrong offset and nonfinite position (stream rejection); out-of-range index (mesh rejection). Existing canonical, static, actual WORLD, software pass repeated. Test-only mutation digests not provenance. No new negative suite by W2.
 
## Sources and next gate (#363)
- https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48678467563/job/149622662083
- https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48678467563/artifacts/16472125262
- https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48678467563/artifacts/16470504240
- https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48678798659/job/149624245687
 
Recommend close exact review-package independent technical intake after QA-E/WORLD confirmation; no visual acceptance. ART owner adopt reader correction, WORLD/LEAD own production hook and actual existing asset drop-ins. QA-F review real frames, use one existing capture path. W2-04 hardware coordination: no new device run until meaningful integration batch; Mac native Metal not yet verified. W2 local Python/NumPy/Pillow inspected existing artifacts, no Godot execution or production edits. Rollback docs-only branch can be omitted; original renderer unchanged. Next actual combined asset capture, not another proxy benchmark. No main, foreign branch, CI workflow or deploy changes.
