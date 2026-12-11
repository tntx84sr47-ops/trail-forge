# FAUNA-04A — wolf, fox, rabbit portable wildlife candidates
Owner #942; PR #886; base FAUNA-03F pin 3ea205a5db0468566fbb3564835eeda4b8445059. Main data/animals.json confirms land IDs wolf, fox, rabbit. Open issue/PR search found no dedicated competing art implementation claim. Existing combat wolves and world rabbit spawning untouched; no gameplay, runtime, main, CI or deploy edits. Only new fauna04a-* sources/docs.

## Anatomy and motion
Three distinct authored axial anatomy profiles; connected manifold body/limb/ear/tail mesh, 23-bone rig incl segmented tail, four skin-weighted limbs. Near 540 vertices/1076 tris, mid 444/884 for each species. Wolf 1.075m, fox .735m, rabbit .490m authored full height incl ears; not zoological reference sizes. All source geometry below 1500-triangle budget; no facial optical sockets or new far LOD. Original procedural geometry, not professional reference-scanned sculpt.
Rabbit initially 45/38 strict bind crossings near/mid, corrected socket/body/foot proportions and ankle weights. Initial hop/run candidates also had folds; calibrated stride, hip drop, foot blend and lift to remove detected failures in final sampled matrix. Uses FAUNA-03F spatial quaternion IK with new species-specific contact profiles, fixed world anchors and curved root path. Seven sequences per species: stand→walk→trot/hop→run/bound→steady run/bound→reverse transitions to stand. Rabbit hind/front pair timing synchronized during hop/bound; not physical jumping simulation. Authored conservative visual motion speeds (wolf fast 1.344m/s, fox 1.125m/s, rabbit .287m/s); not realistic maximum animal sprint, no actual locomotion authority, steep terrain, obstacles, attack, pounce or reactive states. 
Analytic audit: 283446 assertions, 9198 poses, 3150 strict crossing frames, zero detected final crossings or unreachable contacts on flat and synthetic slope/rolling curves ±.18/m. Max FK 7.66e-16m, penetration 3.82e-16m, fixed sampled stance drift zero. Closed oriented manifold and Euler, unit normals, weights, quaternion checks. Strict detector excludes adjacent, tangential and coplanar intersections; sample only. 

## Materials and exports
Nine procedural coat presets: wolf gray/sable/black, fox red/cross/silver, rabbit agouti/sandy/dark. Anatomically placed pigment masks for muzzle/eyes/ears, dorsal and belly patterns, fox leg and tail contrasts; deterministic direction-dependent relief field. Painted eyes only; not actual optics or strand fur. 18 atlas sets (3 species x 2 LOD x 3 variants); 1024² near, 512² mid; BaseColor RGB sRGB, tangent normal linear, ORM linear. Connected projected chart path from FAUNA-03A; one primitive, no mip sampler (not the 03B bounded mip chain). Atlas and palette data shared by species/tier/variant/seed; no per-individual texture. Three maps per palette. Estimate max all 9 near + 9 mid at RGBA8 without mips = 135 MiB, not measured. 
| Species | Near/Mid render vertices | Near/Mid charts | Near/Mid default binary bytes |
|---|---:|---:|---:|
| Wolf | 1066/893 | 73/66 | 607124/591440 |
| Fox | 1059/881 | 71/63 | 513080/496976 |
| Rabbit | 1089/902 | 80/71 | 525104/508244 |
Six default in-memory glTF documents with 42 total 60fps quaternion/world-trajectory clips generated and decoded. Other 12 combined glTFs not generated here; optional CLI supports all. 
Material audit: 161226 assertions, 70560 interior bilinear probes, 54 PNG stored-zlib exact raw RGB roundtrips (106168320 pixel bytes), CRC/Adler verified. All 18 atlases zero raster overlaps and sampled bilinear owner violations; wolf mid 5 subpixel faces per palette, fallback dilation. Color MAE range .1687–.4292 in 8-bit sRGB code values vs procedural source, not visual acceptance. Cross fox initially failed palette distinction threshold; stronger shoulder/dorsal mask passes, average delta 3.72–3.88 code values from red. Other fields unchanged. 9000 separate finite field probes performed before cross-mask correction; final atlas audit covers updated cross. 
Decoded motion audit: 174686 assertions, 2388 midpoint poses, 652 sampled crossing frames, zero detected strict crossings after restoring source vertex order. 
| Species | Maximum hoof deviation | Max vertex deviation | Max penetration |
|---|---:|---:|---:|
| Wolf | 7.086mm | 7.160mm | .266mm |
| Fox | 4.455mm | 4.560mm | .294mm |
| Rabbit | 1.819mm | 1.835mm | .038mm |
Decoded flat review only. Combined primary audits: 619358 assertions, 11586 poses, 3802 crossing frames. V8 exact fetched modules executed via import-stripped adapters, not full Node module loader. No external Khronos validator, actual native Godot import, device performance, real animal reference fidelity, artistic screenshots, full suite or Node CLI/filesystem/zlib invocation. 

[Actual source geometry and nine palettes](FAUNA-04A-SPECIES-COMPARISON.svg): software face pigment and geometry projection; not native screenshot or full texture render. No previous matching portable baseline examined for visual comparison.

## Reproduce
`node data/art-manifest/fauna04a-motion-audit.mjs`
`node data/art-manifest/fauna04a-export-audit.mjs`
`node data/art-manifest/fauna04a-material-audit.mjs wolf` (repeat fox/rabbit)
`node data/art-manifest/fauna04a-cli.mjs /tmp/tf-fauna04a default` (or all)
 
## HANDOFF intake
2026-12-09 | ART FAUNA-04A | Suggestions: (1) P0 independent #874 delta only after original pinned scope: external validator/native playback, actual PBR shots, silhouette and device cost; (2) P1 improve canid shoulder/haunch and rabbit foot anatomy, eyes/ears, reference-quality gait and speeds, dedicated far LOD and shared textures; (3) P1 FAUNA-04B birds/small wildlife, check canonical IDs and competing ownership before claim; (4) LEAD append intake once, preserve original pins, no spawn or AI changes. No merge/deploy.
