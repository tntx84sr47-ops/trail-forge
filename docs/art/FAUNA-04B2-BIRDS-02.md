# FAUNA-04B.2 — crane, flamingo, peacock and small bird
Owner claim #942, PR #886, base B1 pin 43885f1c73f77111d8212c556fd37f035cbac21c. Four remaining canonical birdKinds from earlier verified main registry. Open issue search found no competing dedicated art claim. All nine canonical bird IDs now have initial portable art candidates (18 near/mid assets across B1 and B2). Small non-bird wildlife remains 04B.3; 04C reserved. No gameplay, spawn, protected/invasive flags, AI, WORLD, COMBAT, main, CI or deploy edits.

## Implementation
Reused B1 common builder, motion/material fields and exporter via optional inputs; no competing generator/exporter. Ten B1 mesh outputs exactly unchanged; 630 sampled legacy pose objects exactly unchanged. Ten B1 default glTF outputs exact JSON equality comparing previous and extended exporter with same atlas; original B1 frozen pin remains. Added proportional small bird foot dimensions, crane/flamingo flight neck posture and individual material markings, separate peacock decorative train and crest. 
| Kind | Near tris | Mid tris | Near/mid bones | Extended bind width |
|---|---:|---:|---:|---:|
| crane |1280|880|17/17|1.879m|
| flamingo |1324|912|17/17|1.548m|
| peacock |1496|1056|27/25|1.150m|
| bird |1232|848|17/17|.293m|
Authored model bounds, not measured biological dimensions. Separate closed seated components, not watertight whole birds. Peacock train is nine/seven individually articulated simplified vane shells; crest one shell. 4.8 s display clip with smooth raise/spread/hold/fold and minor tremor, no behavior/trigger wiring. Train width .343609m folded -> 1.646093m open (4.79x), top .580454m -> 1.524501m. Both tiers have same outer extent. Deliberate feather and rump overlap, not proof of full fan coverage or reference-quality feather geometry. Painted concentric ocelli and static blue/green sheen approximation, not view-dependent iridescence or individual strand simulation. 
Seven baseline visual clips each plus peacock display; 58 clip instances across eight documents. In-place walk, minimum-height ground envelope, no world foot lock, actual perch grip, physical flight/AI or velocity authority. Crane/flamingo extend neck more in flight. Songbird fold and tail angle corrected after initial opposite-wing/tail intersections; songbird takeoff/flap/land 120Hz sampled keyframes, others 60Hz, not rendering FPS. 

## Executed source and decoded evidence
Exact fetched modules executed using V8 import-stripped adapter, not Node module loader. Analytic audit 146868 assertions, 5626 poses, 986 strict crossing frames, 19210 required seating checks: zero unexpected strict component pairs and zero missing required seats. Allowed seated overlaps intentional; detector excludes tangencies, coplanar/shared cases and does not prove continuous collision absence. Max sampled endpoint difference 4.58e-16m, minimum-height error 3.33e-16m.
| Kind | Export assertions | Every adjacent midpoint poses | Strict crossing frames | Max vertex deviation | Max wing tip joint deviation | Near/Mid binary bytes |
|---|---:|---:|---:|---:|---:|---:|
| crane |48595|1752|224|2.734mm|1.897mm|324460/292072|
| flamingo |49064|1736|222|2.218mm|1.526mm|325572/294708|
| peacock |77724|2306|294|1.543mm|1.024mm|560012/485820|
| bird |57656|2222|282|.706mm|.456mm|395480/361928|
All eight in-memory glTF docs decoded, all adjacent key midpoints checked. Export audit 233039 assertions, 8016 poses, 1022 crossing frames, no unexpected strict crossings. Max decoded penetration .0222mm. Combined 379907 assertions, 13642 poses, 2008 crossing frames. Combined export invocation initially timed out; split per-species runs succeeded. Analytic seating counter reported separately, not added to assertion count.
Eight atlas sets 1024/512, 24 PNG maps (base sRGB, normal/ORM linear), exact stored-zlib roundtrip 47185920 RGB bytes, CRC/Adler and UV/skin stream checks, 36112 interior color probes. No raster overlaps or sampled bilinear owner violations. Color MAE .325–1.125 8-bit code values vs source field. 42–180 subpixel faces/atlas, especially thin peacock train; dilation fallback and linear no-mip sampler; not bounded mip chain. Estimated all four near/mid RGBA8 maps resident 60 MiB without mips, not measured. No per-instance textures. No external Khronos validator, actual Godot import, full suite, actual rendered art acceptance, native/device profiling or Node filesystem/zlib invocation. 
[Actual source peacock display](FAUNA-04B2-PEACOCK-DISPLAY.svg): matched camera/scale z-buffer and per-pixel source pigment, not native PBR.
[Actual source remaining bird poses](FAUNA-04B2-BIRD-POSES.svg): six matched source geometry projections, not game screenshots. Neither preview visually inspected in engine.

## Reproduce
`node data/art-manifest/fauna04b2-motion-audit.mjs`
`node data/art-manifest/fauna04b2-export-audit.mjs crane` (repeat flamingo/peacock/bird)
`node data/art-manifest/fauna04b2-cli.mjs /tmp/tf-fauna04b2 all`

## HANDOFF intake
2026-12-09 | ART FAUNA-04B.2 | Suggestions: (1) P1 04B.3 small non-bird wildlife, check canonical roster and current dedicated owner claims first; (2) P1 refine peacock fan coverage, iridescence, feather UV density, crane/flamingo neck/leg physiology and true branch/ground contact; (3) P1 04C shared texture residency and far LOD, no production integration without LEAD; (4) P0 independent existing #874 follow-on after original frozen scope, external validator and native Godot/Apple visual and performance acceptance; (5) LEAD append intake once. Preserve B1 pin and unchanged default exporter contract. No merge/deploy.
