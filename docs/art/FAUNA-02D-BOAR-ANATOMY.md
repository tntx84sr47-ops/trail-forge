# FAUNA-02D — Wild boar: anatomy, coat and motion
Base C: 01087c2d8ea51ef95ff1312af48332bb5a52c96b. PR #886, ART-only. Existing FAUNA-01 #870 pin unchanged. Species is Sus scrofa; source references: USDA APHIS https://www.aphis.usda.gov/operational-wildlife-activities/feral-swine/identification and Missouri MDC https://mdc.mo.gov/discover-nature/field-guide/feral-hog-feral-swine . No copied models or photos.

## Candidate asset
High shoulder, sloped rump, deep trunk, short legs, wedge head and snout, triangular ears, straight tail and two curved lower tusks. One closed connected body plus two independently closed dental parts intentionally seated in muzzle. Individual tusk local tube frames corrected after self-crossing detection. The combined mesh is NOT intersection-free: seated tusks overlap the body by design. Actual dental seating, upper tusks, split hoof silhouette, age/sex anatomy and biological accuracy still require artistic review. 21 species-specific joints, original body proportions. No deer rig cloned as geometry; common sagittal math and glTF/atlas infrastructure reused. 

| Metric | FAUNA-01 near | FAUNA-02D near | FAUNA-02D mid |
|---|---:|---:|---:|
| Connected parts | 24 | 3 | 3 |
| Welded vertices | 576 | 560 | 508 |
| Triangles | 1056 | 1108 | 1004 |
| Render vertices (UV split) | 576 | 3324 | 3012 |
| Rig joints | 0 | 21 | 21 |
| Clips | 0 | 6 | 6 |
| Atlas | none | 1024² | 512² |

Walk, trot, run (authored 1.59 m/s, not real maximum sprint), idle, alert and rooting approach. Terrain-aware sagittal foot IK and actual rigid hoof vertices determine stance. Rooting is a crouch/head motion, not digging, dirt displacement or gameplay; flat nose clearance min 1.159 mm. Ground validation only for synthetic profiles; no roll, lateral stepping, steering, steep obstacles, gait transitions, high-speed sprint or true jaw mechanics. No AI/server/world behavior changed.

Three deterministic material presets (dark, russet, grizzled), directional bristle relief, dark crest, pigmented eye, snout and ivory tusk field, baseColor sRGB/normal linear/roughness linear. Bristles are material relief, not strands; eye is appearance mask. Three maps with one primitive/material; no mip filter provisional because per-triangle chart gutters 2 px. Estimated RGBA8 residency 12 MiB near / 3 MiB mid per set without mips, not measured device memory. Prefer shared palette/UVs, compression and mip-safe production unwrap rather than unique per-animal textures. Mid triangle reduction only 9.4%, far LOD absent.

## Measured evidence
Exact current fetched sources executed through V8 adapters: 200,040 assertions passed, 5,790 analytic poses across two LODs (flat six clips, ±12% and rolling synthetic terrain three moving clips), 1,470 strict crossing probe frames per-part checks, zero detected body self-crossings and zero individual tusk self-crossings. Intentional body-to-tusk overlap excluded; strict detector excludes coplanar, adjacent and tangential cases and sampling is not a proof. Max sampled analytic FK residual, vertex penetration and consecutive stance Z drift <1e-7 m. Decoded glTF key-midpoint max target deviation 2.0173 mm (trot), penetration 1.7947 mm (run), both under 9 mm threshold. Both LOD default dark atlases and glTF documents generated, UV/tangent/skin streams, decoded float values and six PNG headers checked; no external validator or PNG full decode for boar. Mid variant baseColor FNV-1a32 dark 641e4405, russet 2f651048, grizzled d3730138. Default deer C mid atlas maps byte-for-byte and mesh JSON exactly preserved after optional sampler seam; other deer exports not rerun in this tranche.
 
[Source comparison](FAUNA-02D-BOAR-COMPARISON.svg) projects old and new source meshes at same camera/scale and shows run/rooting/alert poses. Color samples per triangle from procedural field; not a full PBR renderer, native screenshot or claim of finished visual quality.
 
## Reproduce
`node data/art-manifest/fauna02-boar-audit.mjs`
`node data/art-manifest/fauna02-boar-cli.mjs /tmp/tf-boar dark 27`
Repeat with russet/grizzled. Node CLI and zlib not executed here; external Khronos/glTF, actual Godot import/playback, full suite, Apple device performance and real visual acceptance pending. No merge or deploy requested.
 
## HANDOFF intake
2026-12-09 | ART FAUNA-02D | Suggestions: (1) P1 ART FAUNA-02E independent raccoon body/hand/tail proportions and species gait; (2) P1 ART boar native dental/eye and hoof review, full-speed motion and lateral balance after acceptance; (3) P1 ART shared UV charts, mip-safe atlas, material reuse and farther animal LOD; (4) ASSET-QA A/B/C/E add exact #886 D delta only after pinned existing scope, no duplicate claims; (5) LEAD append intake once and keep WORLD authority for animal spawning/motion/terrain. No runtime edits.
