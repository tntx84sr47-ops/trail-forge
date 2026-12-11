# FAUNA-03E — age and adult anatomy, antlers, coat, motion, export
Owner claim #942, PR #886. D pin ab6d2e7c555b052b9ffec4600fd7c90a9b96d396. This tranche includes the first bind-anatomy commit 7b59a9fc800f507c8131bae836c6deb313207b94 and subsequent E work. Only E modules and documentation changed. No existing FAUNA-02 or 03A–D assets, main, runtime, shared or AI files modified.

## Delivered candidate
Three authored adult female / adult male / juvenile proportion profiles for deer, boar and raccoon, two LODs each. Nonuniform analytic head/body proportions and exact forward/inverse mapping; scaled joint locations, leg geometry and cadence, original weight assignments. Two three-branch antler racks on adult male deer only, six closed separate branches seated deliberately overlapping at connections, roots inside head section. Not a welded antler mesh, no contact/collision authority or full inter-part clearance guarantee. Juvenile boar has no adult tusks. Adult female boar retains smaller (scaled) adult tusks. Coat defaults are authored visual choices (not sex-dependent biological rules): fawn spots, piglet longitudinal flank stripes, soft juvenile raccoon pigmentation; original source patterns remapped to changed proportions. No copied images. Separate ray-cast age eye anchors and scaled radii; optional, no runtime eye attachment or age morph export. Near and mid only; no age-specific far LOD, no age progression/gameplay or actual sex selection. Juvenile is not a newborn model.

| Species | Female height | Male height | Juvenile height | Female/male/juvenile near triangles | Mid triangles |
|---|---:|---:|---:|---|---|
| Deer | 1.690 m | 2.118 m with antlers (1.917 m body) | .992 m | 1108/1416/1108 | 916/1136/916 |
| Boar | .902 m | .980 m | .451 m | 1108/1108/948 | 1004/1004/884 |
| Raccoon | .445 m | .487 m | .296 m | 1236/1236/1236 | 1044/1044/1044 |
Measurements are authored source asset bounds, not zoological reference data.

Age motion uses normalized scale solver, juvenile cadence period .78 of source, male 1.04. Six deer clips incl gallop, six boar, seven raccoon; 19 unique named cycles, 114 clip instances across 18 exports. Locomotion on flat and bounded synthetic terrain, stationary gestures flat only. In-place, no transitions, full-speed real sprint, dynamic balance, physics or actual AI. Adult male rooting head amplitude .94 to fix initial 2.37 mm ground penetration. 

## Executed geometry / animation evidence
Exact fetched modules executed through V8 adapters: 217,502 assertions, 18,720 analytic poses including 7,776 terrain samples (near/mid; 3 stages; three moving clips on ±6% and rolling synthetic .009*sin(5z)). 4,680 strict per-component crossing frames, zero detected. Maximum analytic vertex penetration 5.0e-16 m, FK 5.53e-16 m, sampled longitudinal stance drift 4.45e-16 m; both antler root x rays seated. Closed oriented manifold and Euler per component; inverse mapping and surviving source skin weights exact to tolerance. 216 bind eye visibility frames, no sampled visible globe pixels at full closure. Strict detector excludes shared edges, coplanar/tangent cases and intentional cross-component seating; no continuous collision proof. 

## Executed export evidence
All 18 in-memory textured glTF documents generated from exact selected-species modules; V8 adapter used throwing stubs for unrelated species in each export run because one combined fetch exceeded tool-call budget. Actual tested species code unchanged. 
| Species | Assertions | Decoded pose midpoints | Max hoof error | Max vertex penetration | Max any vertex deviation |
|---|---:|---:|---:|---:|---:|
| Deer | 66548 | 1780 | 2.257 mm | .654 mm | 5.154 mm |
| Boar | 61756 | 1680 | 2.125 mm | 1.575 mm | 15.031 mm |
| Raccoon | 68660 | 1910 | 1.098 mm | .496 mm | 6.249 mm |
Export assertions total 196,964; decoded poses 5,370. 54 RGB PNG maps: 106,168,320 bytes of raw RGB pixel samples exactly round-tripped via stored zlib, CRC and Adler32 verified. Geometry stream, skin, index order, UV/tangent and accessor bounds checks. Combined geometry/export: 414,466 assertions; 24,090 analytic/decoded poses; 4,680 sampled per-component crossing frames. Source metadata-only follow-up changed coat labels, no geometry/equation changes. No external validator, native GPU, Node CLI/filesystem/zlib, actual real camera, full test suite, native lighting/visual or animal biological accuracy tested.
 
Age atlas uses original 03A connected projected chart path; 1024² near, 512² mid, no mip sampler. Not the aligned 03B bounded mip bundle. 39/40 subpixel faces male deer near/mid and up to 19 adult boar faces; dilation fallback. Tested appendage density weights: deer 2x/2.5x reduces empty 39→22 near/40→27 mid but body color MAE .313→.350 / .678→.826 (8-bit sRGB); constant antler color error .282 unchanged. Boar 2.5x near reduces male empty 16→1 but body MAE .923→.983; constant tusk color error unchanged .162. Keep original packing rather than sacrifice body fidelity for proxy metric. No claim of improved optical realism or texture-normal fidelity. Separate age presets share fixed species/stage/tier/seed resources; if all nine near + nine mid loaded, estimated 135 MiB at 3 RGBA8 maps without mips, not measured. No per-animal private texture requirement.

[Actual source comparison](FAUNA-03E-AGE-COMPARISON.svg): nine near meshes, fixed scale and camera within species, pigment sampled per triangle. Not native PBR/game screenshots.

## Reproduce
`node data/art-manifest/fauna03-age-audit.mjs`
`node data/art-manifest/fauna03-age-export-audit.mjs deer` (repeat boar/raccoon)
`node data/art-manifest/fauna03-age-cli.mjs /tmp/tf-fauna03e all`
CLI emits 18 glTF and 18 eye-anchor JSON plus manifest. Node filesystem and compressed PNG invocation not run here.
 
## HANDOFF intake
2026-12-09 | ART FAUNA-03E | Suggestions: (1) P1 FAUNA-03F improved limb/paw articulation, multi-axis posture, contact and responsive motion transitions, no WORLD/COMBAT authority changes; (2) P1 optional age-specific far LOD and shared age palette budget, improve antler branch unions and eye/lid fit at native close range; (3) P1 adult/juvenile locomotion native compare, actual reference review of sex proportions and coat, no automatic growth behavior; (4) P0 existing ASSET-QA #874 follow-on after pinned original scope: external conformance, actual Godot playback, matched screenshots and device cost; (5) LEAD append intake and update #942 canonical tree once. Prior pins remain intact; no merge/deploy.
