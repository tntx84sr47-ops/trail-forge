# M3j — adult and elder portrait variants, expression diagnostic

Extends M3i using the same existing CC0 MakeHuman-derived adult head. Six new procedural studies: weaver, gardener, scholar, elder-weaver, elder-carpenter and elder-ferryman. Feminine-presenting/older silhouettes are exploratory deformations of the existing male-derived topology, NOT an independently authored female/elder anatomical base. No assignment to actual game NPCs or new third-party source.

## Delivery
- Optional deformation/color callbacks in existing buildNpcPortrait (default M3i unchanged).
- npc-portable-age.mjs: localized cheek volume, temple/jowl changes, nasolabial and marionette fold hints, restrained asymmetry, age-related vertex color mottling. Shared neck/scalp and two protected eye neighborhoods preserved. The geometry is intentionally conservative around the eyes and scalp. No microtexture, age simulation or physical skin shader.
- Actual representative weaver and elder-carpenter glTFs, plus six-head generator/audit: node data/art-manifest/npc-portable-age-audit.mjs --export (writes npc-age-generated/).
- docs/art/NPC-PORTABLE-M3J-PREVIEW.svg: actual software raster from head meshes, front and three-quarter, same camera/light; bare heads without eye/hair attachments. Not Godot or PBR appearance.

## Evidence
Exact source/assertion bodies executed in JS isolate against actual committed glTF; Node entrypoint, Khronos validator, Godot, tsc, device tests not run.
- Six heads, 4435 vertices / 8440 triangles each, 405440 binary bytes each, three source morph channels. Maximum neutral displacement 11.85..18.38mm; incremental age/soft tissue/asymmetry feature displacement 4.18..9.37mm. Protected positions and blink deltas exactly unchanged; no neutral degenerate triangles or negative dot versus baseline normals. Min neutral area ratio .5819, min neutral normal dot .8026.
- Full amplitude expression comparison 27 combinations/head, 162 total; zero degeneracies by threshold, but source itself has 1386 negative normal-dot triangle states per 27 combinations. Variants have 1404..1557 such states (54..180 new relative to corresponding source states per profile, some previous states removed). Negative dot is a greater-than-90deg normal rotation diagnostic, NOT proof of winding inversion or intersection. Do not declare unrestricted facial motion approved.
- Restricted diagnostic preview grid 0..0.125 per channel, five evenly spaced values, 125 combinations/head, 750 total, 6,330,000 triangle states. Zero negative dot/degenerate states, min normal dot .3528678. This is sampled only, not a continuous proof or visually validated expression. Full blink and mouth opening are not solved by limiting amplitude; original deltas remain unchanged in exports.

## Next
1. P0 ART investigate source eyelid and jaw deformation with actual native view, separate eye occlusion and mouth interior, distinguish legitimate normal rotation from foldover and collision; author corrective shapes instead of presenting .125 cap as a blink.
2. P1 ART independent feminine/elder source topology/shape with verified licenses, body/neck/hand palette, age-appropriate silhouettes.
3. P1 ART shared eye/hair assembly native fit, eyebrows/lashes, gray hair and varied grooms.
4. P1 ART calibrated skin maps, wrinkle normals, roughness and LOD expression preservation.
5. P0 WORLD/LEAD native Golden Scene matched captures, actual device budgets before runtime integration; keep original assets default until review.
