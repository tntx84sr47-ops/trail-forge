# M3k — local expression repair, optional head bake

Extends M3j; no change to source head, existing NPC exports, gameplay or native runtime. Uses original CC0 MakeHuman-derived topology and deltas. This is an offline geometry repair, not authored facial motion or a physical blink.

## Implementation
- Weld exact duplicate source positions across UV seams for a shared displacement field; preserve split vertex UVs.
- For each triangle and one linear morph weight t, projected signed area relative to neutral is the exact quadratic 1+B*t+C*t². Find its minimum on [0,1] (endpoints and interior extremum). Project local displacement gradients of failing triangles toward a positive margin, with bounded iteration count and two-ring support around original nonzero deltas. No universal weight clamp.
- Protect source eyelid trajectories close to an ellipsoid derived from the shared eye geometry bounds. This diagnostic is not an actual eyeball surface intersection test.
- For all tested heads, active displacement differences from distinct channels never overlap on a triangle. Consequently individual quadratic minima certify the projected area for the entire combined three-weight cube [0,1]^3, not just a sampled grid. Any overlap fails this particular certificate. Numerical certificate rechecked after Float32 bake.
- Append new POSITION and NORMAL morph accessors to existing binary data, preserving original neutral geometry and other metadata; normals are recalculated at single-channel endpoints then exported as deltas. Interpolated/mixed normals and native shading still need review.
- Optional hero-portable-head-repaired.gltf; generate all thirteen using node data/art-manifest/npc-facial-audit.mjs --export. Original assets remain default. Added 319320 binary bytes/head including normals and retained source accessors; optimize before shipping.
- NPC-FACIAL-M3K-PREVIEW.svg: actual head geometry software raster for neutral, full blink, mouth-open and combined, before/after. Reproduce with node data/art-manifest/npc-facial-preview.mjs OUTPUT.svg. No eye/hair attachment, no engine render.

## Numerical evidence
Exact source/assertion bodies executed in JS isolate against actual source GLTF and twelve regenerated NPC variants. Node CLI, Khronos validator, Godot, tsc, physical hardware not run.
- 13 heads x 3 channels, each 8440 face triangles. 1613 triangle/channel projected-area margin failures before, 0 after; worst minimum projected area ratio .12009175 after float32. No overlapping channel edge displacements.
- Minimum retained sum of squared welded displacement magnitudes 97.3868% of original (not mechanical energy); max displacement magnitude no lower than original in the tested channels; maximum local correction 11.9544mm. No global reduction of weights. Neutral positions exact.
- 16 sensitive source eye vertices preserved per head (208 across 13). 21 samples per eyelid channel; original-active eyelid vertex counts below .95 normalized bounding-ellipsoid radius 86 -> 86 per head, no sample-count regression. Existing proxy incursions remain; this does not test newly active vertices, actual eye mesh collision, closure, occlusion, or eye motion.
- 39 channel repairs and 13 exported in-memory GLTF checks passed. Source hero actual optional file and preview committed; other outputs generated offline.

## Remaining gates and next work
1. P0 ART/WORLD native eye/head/hair/neck assembly and matched full-expression playback, actual eyelid and eyeball collision, lip/mouth interior and closure; projected area does not rule out nonadjacent mesh intersections or unrealistic motion.
2. P1 ART add authored facial corrective shapes, separate jaw/teeth/tongue, lip articulation, natural blink and expression timing. Preserve seam and attachment behavior at all poses.
3. P1 ART varied brows/lashes/grooms/beards; synchronize lash attachments with actual eyelid motion, no floating geometry.
4. P1 ART realistic skin PBR maps, wrinkle shading, near/mid facial LOD; remove unused original morph buffers from an independently validated shipping export.
5. P0 WORLD/LEAD native Golden Scene visual acceptance, glTF import validation and actual Apple memory/frame-time measurements before promotion.
