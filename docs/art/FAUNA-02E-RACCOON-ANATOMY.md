# FAUNA-02E — Raccoon: anatomy, forepaw articulation and ringed coat
Base D: 2099882e2ecd381b127a572ec6773052cb593f1e. PR #886, additive ART files only. No existing deer/boar/shared/runtime edits in this tranche, FAUNA-01 #870 pin unchanged.
 
## Candidate
One continuous closed oriented mesh, rounded rump, low chest, tapered muzzle, ears and long three-joint tail. 33 bones include ten independently weighted forepaw digit bones, five per side; scalloped paw outlines and vertex deformation, not five separately modeled fully anatomical finger tubes or grasp constraints. Species-specific anatomical dimensions and contact cycle; common math, glTF and atlas infrastructure reused. No object attachment, grabbing, climbing, swimming or terrain mutation. Seven flat in-place clips: walk, trot, short run (authored 0.70 m/s, not full speed), idle, alert, sniff and alternating forepaw inspection. Inspection lifts forepaw up to 43 mm while retaining at least three designated stance contacts; digit-only deformation peaks at 6.498 mm near, 6.466 mm mid. No dynamic stability/center of mass guarantee. Sniff is a lowered-head gesture (minimum sampled nose clearance 139.18 mm), not a ground-contact feeding or sniff simulation. Motion restricted to sagittal plane, no yaw/roll/steering or transitions. 
 
| Metric | FAUNA-01 near | E near | E mid |
|---|---:|---:|---:|
| Closed components | 22 | 1 | 1 |
| Welded vertices | 634 | 620 | 524 |
| Triangles | 1180 | 1236 | 1044 |
| Render vertices (UV splits) | 634 | 3708 | 3132 |
| Bones | 0 | 33 | 33 |
| Clips | 0 | 7 | 7 |
| Texture atlas | none | 1024² | 512² |
 
Three original procedural material variants (silver, brown, dark), bilateral eye mask, pale eyebrows and cheeks, transverse tail rings, darker nose/forepaws and regional fur direction. Three maps: sRGB baseColor, linear tangent normal, linear roughness/metallic; one primitive/material. Eye appearance masks, not optical eyes. Texture atlas provisional triangle charts, 2 px padding and no mip filtering; estimated RGBA8 residency 12 MiB near / 3 MiB mid per variant without mips, not measured. Share small palette of variants; production UV/mips and further LOD optimization pending. No claim of photorealism.
 
## Actual evidence
Exact current source modules executed through V8 adapter: 231,026 assertions passed, 6,176 analytic poses (two LODs, flat seven clips, ±8% and rolling synthetic terrain three moving clips), 1,568 strict crossing frames with zero detected crossing pairs after socket/stride calibration. Initially up to 50 crossing pairs in flat run; downhill residuals subsequently corrected by reducing short-run stride to 0.28 m/cycle. Analytic sampled vertex penetration, hoof/paw FK residual and longitudinal stance anchor drift <1e-7 m. Decoded 60 fps glTF midpoint max target deviation 1.1397 mm and vertex penetration 0.4755 mm. All ten digit bones have nonzero geometry influences; seven clips, 33 skin joints, three PNG headers and decoded UV/tangent/weight binary streams checked. Both LOD default silver atlases exported; mid variant baseColor FNV-1a32 silver fc060647 / brown a597ef1b / dark ec4a7072. Field determinism checked on 900 probes. Strict crossing detector excludes adjacent faces, coplanar and tangential cases; sampled only. Paw FK checks ankle pivot, not every toe contact. No real terrain or physics, independent validator, actual native import/playback, CLI zlib/filesystem, full suite or Apple GPU tests performed.
 
[Source comparison](FAUNA-02E-RACCOON-COMPARISON.svg): matched old/new geometry and run, inspect, face poses projected from actual source. Color field sampled per triangle, not full PBR or native render.
 
## Reproduce
`node data/art-manifest/fauna02-raccoon-audit.mjs`
`node data/art-manifest/fauna02-raccoon-cli.mjs /tmp/tf-raccoon silver 37`
Repeat brown/dark separately. Native material/skin review and matched fixed-camera screenshot gate remain.
 
## HANDOFF intake
2026-12-09 | ART FAUNA-02E | Suggestions: (1) P1 ART FAUNA-02F visual reaction state library, species-aware alert/forage/retreat/weather and reversible transitions, keep authoritative WORLD/COMBAT behavior untouched; (2) P1 ART raccoon true multi-axis forepaw grasp, independent finger shapes, climbing and dynamic balance after native reference review; (3) P1 ART shared UV and mip-safe materials/far LOD across all three species; (4) ASSET-QA A/B/C/E exact E delta only after existing pinned scope, no duplicate claims; (5) LEAD append intake once and review the entire FAUNA-02 branch before runtime hooks. No deployment requested.
