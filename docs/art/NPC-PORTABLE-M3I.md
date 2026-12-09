# M3i — NPC identity and skin portrait pilot

Extends the existing CC0 MakeHuman-derived hero head, not a second character rig. Six original procedural adult face profiles named smith, merchant, ranger, artisan, ferryman and herbalist are art examples only; no NPC IDs, roles, inventory or gameplay associations are changed. They all inherit the same adult base mesh. No new third-party source or license adopted.

## Delivery
- npc-portable-identity.mjs: smooth jaw/cheek/chin/nose/brow deformation, weld by identical source position, recalculate neutral normals, maintain UVs and transform the three existing expression deltas through the same deformation. Protect neck (y <= -0.115m), scalp (y >= .056m), and two 31mm eye neighborhoods. Separate shared eye/hair assets are intentionally not duplicated.
- Skin vertex-color palette with subtle cheek/nose variation, under-eye shading and deterministic weathering; PBR metallic=0 and roughness .728..754. This is not textured skin with pores, normal maps, SSS or physical shading. Matching body/neck color and roughness across profiles remains an integration requirement.
- npc-portable-smith.gltf: actual exported representative head; other five generated from same exact source via node data/art-manifest/npc-portable-audit.mjs --export (writes npc-generated/). No new asset registered in runtime.
- NPC-PORTABLE-M3I-PREVIEW.svg: actual software rasterized geometry contact sheet, front and 3/4 views, same light/camera. Bare heads without separate eyes/hair, no engine/PBR render. Source npc-portable-preview.mjs.

## Evidence
Exact source and assertion bodies executed in JS isolate using existing committed GLTF. Node entrypoint not separately executed; no Godot import, tsc, Khronos validator, actual device or aesthetic review.
- Six meshes, each 4,435 vertices / 8,440 triangles (50,640 total across separate variants), 405,440 binary bytes per head, three existing expression targets.
- Maximum neutral shape change 8.96..18.07mm by profile; 1,266 protected eye-neighborhood vertices each, exact zero position displacement there and at defined neck/scalp regions. Original blink deltas within protected eye neighborhood unchanged.
- Zero neutral degenerate triangles or winding reversals vs source; max float32 normal unit error 4.49e-8. 162 expression combinations checked for finite vertex positions only; no deformed mesh collision, wrinkle normal or facial performance validation.
- Baseline hero untouched. Preview is geometry/color evidence, not proof of professional artwork or actual native performance. Role-specific adult diversity is preliminary; no age, female base, hair/beard variations, body silhouette, actual UV material maps or animation quality claims. Shared eye/hair fit still needs visual review beyond protected vertices.

## Next
1. P0 ART/WORLD inspect actual Godot head/eye/hair/neck assembly on reference camera and different lighting; align body palette.
2. P1 ART author independent female/older adult topology/shape and distinct body silhouettes; avoid treating six male-base variants as complete NPC diversity.
3. P1 ART separate eyebrows, lashes, beard and multiple groom silhouettes; preserve eye fit.
4. P1 ART physically based skin maps and calibrated color/roughness, profile matching neck and hands; add near/mid facial LOD with expression preservation.
5. P1 WORLD profile native memory and frame-time with 1/4/12 unique characters; use shared data where possible, no runtime deformation generation on phone.
