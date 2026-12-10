# FAUNA-04B.1 — five canonical bird candidates
Claim #942, PR #886; base 182082a5953eff0925d1d13465b6b499080304bd. Main data/animals.json confirms ibis/heron/pelican/osprey/spoonbill as canonical birdKinds. No competing dedicated bird art claim found in open issue search. Other canonical bird IDs bird/crane/flamingo/peacock and small wildlife remain queued under 04B; this is the first tranche, not entire package complete. No changes to spawn, AI, protected/photo-only flags, WORLD, COMBAT, main, CI or deployment.

## Delivered geometry and motion
Five independently authored proportional profiles and two tiers each, 17 articulated bones. Separate closed, intentionally seated components (19 near /17 mid); not a watertight whole animal. Head, bill, neck, body, tail, wings, legs, feet; four discrete primary feather lobes per near wing, three per mid wing. Feather lobes inherit adjacent wing blend weights. Simplified toe fan, bill and pouch, painted eyes; no individual feathers beyond lobes, photorealistic sculpt, talon grip, jaw or eyelid actuation. 
| Kind | Near triangles | Mid triangles | Extended bind width | Rest width (near) |
|---|---:|---:|---:|---:|
| ibis |1276|880|.916 m|.452 m|
| heron |1280|880|1.648 m|.755 m|
| pelican |1256|864|2.111 m|1.031 m|
| osprey |1232|848|1.497 m|.686 m|
| spoonbill |1276|880|1.228 m|.593 m|
Widths are authored model bounds, not actual biological measurements. Folded width ~45.8–49.6% of extended bind width, not a full anatomical fold. 
Seven visual clips: idle, walk, perch, takeoff, flap, glide, land. Quaternion shoulder/elbow/wrist motion, paired wings, leg retraction, neck/head/tail gesture. Five cyclic clips and two one-shot transitions. Ground/air transitions have identical endpoint geometry within tolerance: idle→takeoff→flap→glide→land→idle, plus loop closures. No interruptible state machine or derivative continuity guarantee. Vertical clearance is controlled by the lowest skinned vertex and authored flight envelope, not aerodynamic physics. Walk in place, no horizontal ground lock or real branch grip. Ground foot contact is a minimum-height check only. Flight root height is not simulation authority.
Initial opposite-wing crossings eliminated through fold-angle calibration. Ankle-to-foot extension repaired disconnected long-legged toes. Discrete trailing primary lobes were added and their intersections with the same wing explicitly tested. Intersections at intended seated body/head/bill/leg/foot/feather connections remain deliberate; allowed pair classification is not proof of local anatomical union or clearance everywhere within those pairs.

## Evidence
Analytic motion: 159716 assertions, 6790 poses, 1190 sampled strict crossing frames, 20230 required component seating checks; zero missing required seats and zero unexpected pair/same-component strict crossings in sampled frames. Max negative clearance 1.25e-16m; max endpoint vertex deviation 4.45e-16m. Strict detector excludes adjacent/shared, tangential and coplanar intersections. No claim of collision-free continuous motion. 
Ten in-memory textured glTF documents and 70 clips generated. Default bake 60 Hz; osprey takeoff/flap/land 120 Hz. All-key-interval midpoint probes showed osprey maximum vertex deviation 10.409→3.171mm (69.5% reduction); pelican 120 Hz did not improve takeoff, retained 60. These are animation key sample rates, not renderer FPS. 
| Kind | Max decoded vertex deviation | Max wing tip joint deviation | Near/Mid binary bytes |
|---|---:|---:|---:|
| ibis |1.379 mm|.934 mm|319520/288836|
| heron |2.420 mm|1.683 mm|324276/291384|
| pelican |5.618 mm|5.153 mm|322464/291636|
| osprey |3.171 mm|3.067 mm|399444/367656|
| spoonbill |1.709 mm|1.156 mm|319428/289416|
Final export audit 251315 assertions, 9270 decoded midpoint poses (every adjacent key pair), 1182 sampled crossing frames, zero unexpected strict crossings. Max decoded penetration .017 mm. Combined main audits 411031 assertions, 16060 poses and 2372 strict crossing frames. Additional 20230 seating probes included separately as counters, not added to assertion total.
Original procedural directional feather fields, bill/foot roughness, species colors and face markings. Ten 1024/512 atlases, 30 RGB PNG maps (BaseColor sRGB, tangent normal linear, ORM linear), exact stored-zlib roundtrip of 58982400 pixel bytes, CRC/Adler32, stream and seam parity, 42688 bilinear color probes, zero sampled atlas ownership violations and raster overlaps. Color MAE .386–1.028 8-bit sRGB units vs procedural source. 46–68 subpixel faces per atlas, isolated dilation fallback; thin feathers need improved packing/actual render review. Linear no-mip sampler; not a 03B bounded mip bundle. Estimate all five near/mid resident textures 75 MiB at RGBA8 with no mips, not measured. No per-individual textures required. Single material/primitive per candidate. 
Tests executed from exact fetched sources using V8 import-stripped adapter, not Node module loader. No Khronos validator, native Godot import, full suite, actual artistic acceptance, Apple device profiling or Node filesystem/compressed CLI executed. 
[Actual source geometry pose comparison](FAUNA-04B-BIRD-POSES.svg): 15 software projection panels with sampled coat pigment, not native game screenshots, not visually inspected in engine.

## Reproduce
`node data/art-manifest/fauna04b-motion-audit.mjs`
`node data/art-manifest/fauna04b-export-audit.mjs ibis` (repeat heron/pelican/osprey/spoonbill)
`node data/art-manifest/fauna04b-cli.mjs /tmp/tf-fauna04b all`
CLI writes ten glTF documents and manifest; not executed locally.

## HANDOFF intake
2026-12-09 | ART FAUNA-04B.1 | Suggestions: (1) P1 remaining bird/crane/flamingo/peacock art and small wildlife after fresh canonical owner check; peacock fan/crest and species-specific neck/feet need distinct anatomy; (2) P1 refine full wing fold, individual primary feathers, actual ground/branch contacts, anatomical neck/feet and realistic flight; (3) P1 improve subpixel feather UV density and shared distant LOD/texture residency in 04C; (4) P0 existing ASSET-QA #874 follow-on after original frozen scope: external conformance, actual Godot/Apple playback and matched screenshots; (5) LEAD append intake once, no changes to protected species flags or authority. No main merge or deploy.
