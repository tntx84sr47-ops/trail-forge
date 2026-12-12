# H04 G1.11 — first locked starter height review (not export)

H01 lock a914ff6b selects the exact G1.7 maps, not the later anatomical proposals.
Use the existing joined clothed source only. This path allows the actual Blender
review before the final normal is baked, without calling the height map MikkTSpace.

Stage the three pinned PNGs and canonical CC0 base.obj under the manifest folder.
The source .blend must preserve original body quads, POINT INT source_id, UVMap,
H_Skin, H_Rig, a saved Cycles studio and explicitly named actual wardrobe bindings.
The guard rejects triangulated/re-topologized or changed UV input; do not bypass it.
The source recipe and wardrobe review remain the assembler's responsibility.
The supplied skinUvSha256 must be measured from that actual source with the existing
uv_digest; the additional original source-ID/corner multiset comparison is independent
of the manifest digest and allows only cyclic face rotation, not reversed winding.

Manifest fields in addition to the existing identity/provenance/source/wardrobe fields:
- status: LOCKED_STARTER_HEIGHT_REVIEW
- reviewKind: starter-review
- recipeCommit: c627aa4e1985f0dc46a69ebfc733bb2e22e24491
- inputLock: a914ff6b
- tier: medium
- heightEncoding: linear:-0.08mm:+0.08mm
- sourceUvObj: relative path to exact CC0 base.obj
- maps: baseColor, orm, height (each existing path/sha256/colorSpace schema;
  baseColor=sRGB; orm and height=Non-Color). No normalConvention field.
- ormChannels unchanged.

Run existing apply_skin.py command; the output uses a Cycles Bump node at 0.00016m
review distance, no geometry displacement; evaluate actual strength visually.
Output blend has NOT-EXPORT in its name. No final normal, export approval or runtime
change. The older AUTHORED_FOR_REVIEW path remains unchanged in map requirements.
Do not supply the preliminary normal as MikkTSpace. H10 bakes and checks final
normal on the actual final rest mesh separately.

Local Python 3.13.5: 8 mock/source-guard unittest cases and py_compile passed.
Tested helper and test blobs match local git hash-object exactly.
No actual Blender integration, render, full source OBJ verification against a real
blend, or visual acceptance here (bpy and blender absent).

## G1.14 — measure and prepare manifest directly from the staged blend

H01 input update ebd57b19 / 5fcb5037 still pins the original three G1.7 skin maps.
Use the new prepare_locked_review.py with the same Blender Python launcher before
apply_skin.py. This eliminates manual copying of source and texture SHA256,
UV digest, and body height. The canonical base.obj and three maps must be under
the new manifest directory. METADATA.json must explicitly provide identity,
provenance, styleApprovalRef, sourceApprovalRef, author, wardrobeReviewRef and
wardrobeBindings for the actual assembled scene; do not infer or fabricate them.

    "$BLENDER_PY" prepare_locked_review.py -- SOURCE.blend base.obj MAPS_DIR METADATA.json NEW_MANIFEST.json
    "$BLENDER_PY" apply_skin.py -- SOURCE.blend NEW_MANIFEST.json NEW_OUTPUT_DIR

The first command opens the staged blend, requires H_Body / H_Rig and a saved
metre-scale Cycles studio, verifies exact original source_id and UV corner
multiset on H_Skin, measures unmodified skin rest-world Z extent, checks actual
wardrobe object/material assignments and exact locked Git map blobs, and writes
a new manifest exclusively. It does not edit or save the blend. The second
command repeats material guards before actual rendering.

Current main 8390e05e builder creates body mesh and UV but no explicit
POINT INT source_id attribute in its current source. LEAD must stage that
attribute at original construction before rest/mesh edits and preserve original
skin quads; this tool will fail closed without it. Do not assign IDs after
topology changes or bypass the guard. No authoritative assembled starter blend
was supplied to H04 yet. No change to the chosen maps, father identity, or runtime.

Local Python 3.13.5: 8/8 new standard-library synthetic manifest tests plus
py_compile passed. Exact source/test blob IDs match local git hash-object.
Tests cover hashes/color spaces, required references, wardrobe metadata, existing
output, invalid height and UV digest, external input and missing texture.
No bpy/blender on this host; the Blender-dependent main path, actual wardrobe
and source mesh, renders and final tangent bake are still unexecuted here.

## G1.15 — reject hidden source-stage scenes

H02 a5f0d460 now durably includes the source-stage patch against main
8390e05e; H05 stage helper d1c94df6 is a **blob**, available in H05 draft
#1405 head b6f1a6c3. It assigns source_id before rest/topology edits.
H02 intentionally saves source-authoring.blend with body.hide_render=True;
that file is an A-pose fitting source, not a clothed beauty-review scene.
Both prepare and apply now reject body or bound wardrobe invisible in the
active view layer, including object render-hide, camera visibility,
excluded/render-hidden ancestor collections and holdout/indirect-only paths.
Viewport-only flags are not used to infer render visibility. A visible
alternative collection path is allowed. This does not prove actual camera
framing, surface coverage, occlusion, garment fit or final pose. Do not
unhide the intermediate source merely to pass the gate: assemble the real
clothed scene first. H14/LEAD own actual camera framing.

Local Python 3.13.5 py_compile and 10/10 standard-library mock visibility
cases passed; committed helper and test match local Git blob hashes exactly.
Blender itself is unavailable in this host; no actual scene/render test.
