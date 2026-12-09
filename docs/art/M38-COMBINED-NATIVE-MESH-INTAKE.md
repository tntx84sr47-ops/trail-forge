# M38-NATIVE-03B — shared native mesh/material preview and reversible selection
Claim #941, parent #943 at 8a6bef2fa2c7018c633f9005fbe0f077a3a26647. New ART files only. WORLD owns all live scene integration; no automatic scene discovery, physics, collision, lighting or runtime changes.

## Implementation candidate
- combined_review_mesh.gd: validates numeric arrays, clockwise winding, bounds, color/normal constraints and water UV2 consistency. Builds indexed terrain ArrayMesh; uses existing water_review_mesh.gd for water CUSTOM0 RGBA8, UV2 depth/flow magnitude. Flow vector retained in payload but not yet bound as a separate shader channel. Godot readback precision and color semantics remain unverified.
- combined_review_materials.gd: three shared static StandardMaterial3D definitions, matching reviewed source names and roughness (.95 terrain, .22 lake/river), white vertex-color albedo, no texture substitution. One optional shared water ShaderMaterial prepared with both dynamic gates false; not installed in this stage. Original M3.7 lighting authority unchanged.
- combined_review_swap.gd: explicit WORLD-supplied direct-child terrain and water MeshInstance3D lists; duplicate/queued node and existing root rejection. All candidate meshes built before attaching hidden root. Host chooses terrain-only, water-only, both, or neither. Snapshot original visibility on activation; restore exact saved values, detach preview root, queue deletion, reset material references. No collision replacement, no manual frustum culling, no runtime LOD manager. Terrain shadow flag explicitly host supplied; keep policy fixed for matched water-only captures. Water shadows off.

## Proposed hook (WORLD only)
Copy adjacent approved native staging scripts into isolated review project. Host verifies source digest and payload from #943 and supplies typed lists of exact original visual mesh nodes, identity world, approved shader and terrain shadow policy. Keep controller alive until teardown. Main thread only, outside scene-tree notifications:
```gdscript
var preview = CombinedReviewSwap.new()
if preview.stage(world, terrain_visuals, water_visuals, verified_payload, approved_shader, provenance_ok, terrain_shadows):
    preview.select_static(true, false) # terrain only
# later select_static(true, true) for water comparison with unchanged terrain
# on exit/error always call preview.restore()
```
No script copied into godot/** here. Host must handle false return, keep baseline untouched during preview, and ensure explicit lists include all original LOD visual variants but never collision or other objects. Restore before freeing or reparenting originals. A false restore return indicates an original disappeared; do not claim successful restoration.

## Existing QA E/F handoff
QA E verifies actual ArrayMesh channels and AABB, per-material sharing, standard material vertex color and culling, shader resource and GPU compile separately; QA F uses existing matched capture contract (terrain-only first, then static water, restore), with identical camera, light, backend and terrain/shadow policy for water comparisons. Do not run a new independent QA framework. Test failure/repeated select/restore and lifecycle errors on actual engine. Native controller source not executed or compiled here; no FPS/Metal claims. Local Node v22.16.0 available, Godot absent. #943 canonical payload evidence is upstream, not a new native test.

## Next
03C compact payload transport/receipt to avoid expanded JSON array overhead; 03D gated shared water state and native defect corrections; 03E actual frame-driven appearance; 03F LEAD consolidation. All remain claimed under #941. LEAD append intake; no merge/deployment request.
