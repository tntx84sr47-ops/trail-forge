# FAUNA-04B.3b — gecko, skink, gopher tortoise
Owner #942, PR #886. Base 467955bb6b74da4f3cf9d54012131f9436bad8d0. Main data/animals.json verified all three IDs, current open issue search returned only #942 for these terms. Gopher tortoise protected/photoOnly flags untouched. No main, spawn, combat, AI, CI, production runtime or deployment edits. All eight small-wildlife IDs in the claimed B.3 scope now initial candidates, not entire canonical land/water roster; elk/otter/bobcat and water/shore species not claimed here.

## Implementation
Three new independently authored proportional profiles with existing shared closed body topology/skin/export/IK. Six near/mid assets (1056/864 triangles each), 30 visual clip instances, one primitive/material per document. Authored model longitudinal lengths about 0.164m gecko, 0.274m skink, 0.444m tortoise (not verified biological reference dimensions). Gecko broad flattened head and compact mottled body; skink elongated body, striped dorsal color and juvenile-style blue tail, not a definitive species identification or age variant; gopher tortoise dome silhouette and stylized scute color/relief. Gecko feet are simplified broad pads, not articulated adhesive digits. Reptiles keep two unused ear joint placeholders for shared solver (23 total). No climbing, autotomy, shell retraction, digging or feeding behavior.
Tortoise bind initially had two strict crossings in each tier. Raised shell base at hind limb root; final static check zero detected. Upper dorsal region (28 vertices per tier) rigidly bound to spine; lower shell/body boundary is still blended, not a fully separated rigid carapace. Scute material is a stylized procedural grid, not a biologically accurate count. Five transitions: stand/walk, walk/run, run/run, run/walk, walk/stand. For tortoise legacy "run" clip identifier means faster walk with staggered support schedule, not actual sprint. Skink original normalized tail penetration 6.766mm eliminated in sampled matrix by reducing vertical swing; physical tail drag not simulated.
Preserved first tranche exact outputs at base vs current: ten normalized meshes, 650 sampled pose objects and 1000 material samples. No full original glTF byte parity rerun. 

## Evidence
Final analytic gate 159366 assertions, 4410 poses, 1530 sampled strict crossing frames, zero detected unexpected crossings, unreachable contacts or significant ground penetration. Mild normalized synthetic terrain and flat, curvature ±.15/m normalized. Max normalized FK 9.82e-17m, penetration 7.55e-17m, stance anchor drift zero. Normalized solver followed by uniform scale .17/.21/.64 for portable export. Strict detector excludes tangencies/coplanar/adjacent; sampled not continuous guarantee. 
Dorsal rigidity independent gate 13720 reference-distance checks, max error 5.56e-17m normalized, 28 selected vertices in each LOD, five transitions. Not proof of rigidity of whole shell.
| Kind | Export assertions | Adjacent midpoint poses | Crossing frames | Max hoof | Max vertex | Near/mid binary bytes |
|---|---:|---:|---:|---:|---:|---:|
| gecko |42680|1656|210|.245mm|.279mm|426128/410864|
| skink |45294|1760|224|.261mm|.267mm|446804/431204|
| gopher_tortoise |88712|3488|442|.313mm|.405mm|788276/773012|
Decoded audit 176686 assertions, 6904 midpoint poses, 876 sampled strict crossing frames, zero detected; max penetration .008941mm. All six in-memory glTFs generated and every adjacent key interval midpoint checked, 60Hz sample rate, flat authored trajectory not actual terrain runtime. 
Six 1024/512 atlases, 18 RGB PNG maps, 35389440 exact pixel bytes, 762 material roundtrip assertions (CRC/Adler, stored zlib). Zero raster overlaps, 0–18 subpixel faces per atlas and dilation fallback. Linear no-mip sampler, no GPU texture residency or compression acceptance. Additional 6000 bounded field probes. Combined primary audits including dome: 350534 assertions, 11314 analytic/decoded poses, 2406 crossing frames. Compatibility probes and material field probes separately reported. V8 import-stripped exact fetched source adapter, not Node module loader; no external Khronos validator, full suite, actual Godot import, native screenshots/visual acceptance, Apple profiling, CLI filesystem/zlib execution. 
[Source geometry bind vs moving](FAUNA-04B3B-REPTILE-POSES.svg), six software projection panels, fixed camera/scale by species, source face pigment not native PBR, not inspected in engine.

## Reproduce
`node data/art-manifest/fauna04b3-motion-audit.mjs` (default expanded to all eight kinds)
`node data/art-manifest/fauna04b3-tortoise-dome-audit.mjs`
`node data/art-manifest/fauna04b3-export-audit.mjs gecko` (repeat skink/gopher_tortoise)
`node data/art-manifest/fauna04b3-material-audit.mjs gecko` (repeat skink/gopher_tortoise)
`node data/art-manifest/fauna04b3-cli.mjs /tmp/tf-fauna04b3b gecko` (repeat or all eight)

## HANDOFF
2026-12-10 | ART FAUNA-04B.3b | Suggestions: (1) P1 FAUNA-04C next: inventory actual candidate assets, far LOD, material/texture residency, animation streaming and native handoff budgets; coordinate with LEAD and existing #874 QA; (2) P1 future anatomy: fully rigid independent shell boundary, claws/digits, true climbing/adhesion, more faithful species pigmentation/eyes; (3) P0 independent #874 delta after original frozen scope, external native conformance and visual/device capture, not duplicate QA; (4) LEAD append intake once, preserve all original pins and protected flags. B first candidates delivered, not release accepted. No merge/deploy.
