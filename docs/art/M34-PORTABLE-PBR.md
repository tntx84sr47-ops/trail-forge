# M3.4 — portable PBR material tranche (2026-12-08)
Base: 65eb6b9562d9511684cc3e541c3bcae41bc2c0c7. ART only. Mapping: M3.4 = materials (M3d in APPLE-FIRST-PRODUCTION-PLAN); M3.6 equipment has its own branch. No gameplay grade, renderer, Godot runtime or economy changes.

## Deliverables and provenance
Ten original deterministic procedural surfaces in m34-portable-pbr.mjs: forged iron, polished steel, oak end/longgrain, natural/waxed leather, linen/wool, limestone/slate. Five appearance grades (0–4); not an item-stat or progression rule. Shared physical tile dimension in metres and relief amplitude in metres, linear-light colour mixing, periodic wrapped derivatives, packed linear ORM (R occlusion, G roughness, B metalness), tangent-space normal (+Y relative to UV tangent frame). No third-party source images. This is a starter authored procedural material family, not scanned or artist-painted AAA textures. Existing surface-art remains untouched. No runtime texture baking.

## Reproduce
```sh
node data/art-manifest/m34-pbr-check.mjs
node data/art-manifest/m34-pbr-export.mjs /tmp/m34-pbr 256 0,2,4
```
Expected 30 swatches, 90 PNG maps, one glTF + buffer + manifest. Copy the whole directory into a scratch Godot project and import m34-swatches.gltf. Keep base colour sRGB and ORM/normal linear, do not enable sRGB on normal/ORM; check Godot normal import orientation with directional light. The swatches retain each tile's physical dimensions; use a common 0.5 m review plane with UV repeat = 0.5/tileMeters when comparing density, and real asset UV orientation (wood along grain). glTF materials reference the packed ORM twice, not two images. Grade 0/2/4 examples by default, all five optional. No material-dependent extra draw call guarantee: reuse shared materials, batch/atlas only after measured profiling.
Estimated RGBA8 mip storage 10 x 256² x 16 = 10 MiB for one grade; 30 = 30 MiB, excluding engine copies/overhead. At 128: 2.5 MiB one grade; at 512: 40 MiB. Export 32..1024 allowed; only load needed materials/grades and profile texture compression (Godot import VRAM settings) on Apple hardware. No promise of memory or performance.

## Evidence / blockers / acceptance
370 assertions passed in the JS tool on the exact generator function body and inputs before commit: 10 materials × 3 grades × 12 checks plus 10 grade colour differences. Repeatable Node script added; repository Node run and PNG/glTF export, validator, Godot import, visual/device render and frame time NOT executed. Test excludes seam proof, actual normal convention on imported mesh, texture compression, physical appearance and roughness calibration. No simulated images presented as screenshots. Do not mark M3.4 complete until import/validation and genuine matched renders pass.
Review gate: existing flat/current PBR vs M3.4 with identical mesh, camera, environment, exposure, resolution and pose; dry diffuse daylight plus grazing light to show normals, and night/wet later. Include hero cloth, steel tool, leather tack, timber bench, stone wall and compare at phone gameplay scale and close-up. Capture real device/backend and memory; retain baselines and quality profiles. WORLD/LEAD owns Godot integration and CI, ART owns material corrections.

Suggestions: 1. P0 WORLD/LEAD import 30 swatches and run glTF validator, directional-normal check and matched Metal capture after WD gate. 2. P1 ART add actual authored/scanned source maps with provenance for hero textile/leather/metal rather than endlessly adding procedural noise. 3. P1 ART/M3.6 agree per-asset UV grain and metres, use existing grade IDs as cosmetic selectors only. 4. P1 WORLD measure texture residency/compression on M2 8GB and iPhone; no all-grade preload. 5. P1 ART add seam and roughness/metalness distribution checks after visual calibration.

## Follow-up: M3.4 v2, independent workmanship and use
Grade 0–4 is workmanship/finish, condition 0–1 is wear (1 new), independent cosmetic inputs. The generator attenuates selected high-frequency details near Nyquist instead of changing their frequency with resolution; this is not a full offline mip/filter validation. No game rule changed. 2440 assertions passed by executing the exact updated generator source in the JS tool (10 materials, 4 resolutions, 3 grades, 2 conditions: deterministic channels, alpha, unit normals; separate grade/wear colour and roughness checks). The newly committed Node package test additionally checks PNG CRC, colour encoding, inflated pixel roundtrip, geometry, tangent sign, ORM reuse and matching scenes; it has not been run in Node, because local git cannot resolve github.com and Godot is absent. The former 370-check script remains a simpler baseline.

Commands:
```sh
node data/art-manifest/m34-pbr-package-check.mjs
node data/art-manifest/m34-pbr-export.mjs /tmp/m34-new 256 0,2,4 1
node data/art-manifest/m34-pbr-export.mjs /tmp/m34-worn 256 0,2,4 .25
``
Each glTF now contains PBR detail and a separate flat-reference scene with identical transforms/geometry. Flat reference is not a capture of the previous game renderer. Importers may only expose default scene; select scene 1 using a glTF viewer or create a separate import file with scene=1 in a scratch directory. Separate output directories required for different conditions. Review in matched lighting and camera. Real device and visual gates remain open.

HANDOFF moved to isolated docs/art/M34-HANDOFF-INTAKE.md to remove the conflict with concurrent updates in main. LEAD must append its entries and regenerate board; do not overwrite current HANDOFF.
