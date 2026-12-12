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
