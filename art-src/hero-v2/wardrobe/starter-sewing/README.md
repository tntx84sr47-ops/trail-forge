# H08 exact starter sewing sequence

H01 first internal review authorizes the existing lower cut (H01 #1398 comment 7642180542) and original tunic. This package is the single starter-only execution bridge, not a new body, costume or historical decision.

- First use H02/LEAD's existing source runner and H10-reviewed actual post-rest body. Do not run legacy adult-only sewing script against this source. Use a disposable source blend with the canonical 13380 H_Skin source IDs and one neutral armature. Do not attach final facial keys before reviewed rest bake.
- Import the pinned flat cut as reference, arrange its separate panels around that exact body in Blender, retaining original vertex order. Author the gathered waist placement (not uniform shrink of the cut), legs and 25mm nominal cuff/boot mismatch; arrange tunic over fitted lower. The runner intentionally does not guess preposition or fabricate a garment fit. Placement JSON schema below; coordinates are evaluated WORLD Blender metres, Z up; a single original index for every flat vertex. Preserve orientation of map.faces, keep small positive sewing gaps, no initial crossing. Use the map's exact ID correspondence, not OBJ importer ordering.
- Execute lower first, review its actual fit and seam receipt, then tunic with lower OBJ/receipt from same body blob. Use the existing H08 belt fitter on the tunic weld; inspect actual cloth anchor, belt compression, fastening and boot overlap. H09 remains static until authored ranges/weights. H10 owns skinning, final export and runtime.

```json
{
  "schema": "h08-post-rest-placement/1",
  "kind": "lower",
  "map_blob": "6cb75ce1f89d06375ac6dfa96095f443c244e7df",
  "body_blob": "ACTUAL_POST_REST_BLEND_GIT_BLOB",
  "rest_stage": "H10-reviewed-post-rest",
  "basis": "Blender metres Z up",
  "body_object": "H_Skin",
  "frames": 180,
  "positions": []
}
```

positions must contain all 2856 lower or 4090 tunic actual authored 3D positions, not the empty example. For tunic use map blob caaaef0e49e63245dfebeb376d54fd713e3e81a1 and add lower_obj/lower_receipt paths to the accepted static lower run. Rest stage label is an explicit executor attestation, not independent proof. Compute body blob using git hash-object. `python sew_starter.py -- POST_REST.blend lower-map.json lower-placement.json OUT_LOWER` then same command with tunic map/placement and fresh OUT_TUNIC. Use LEAD's existing Blender 5 environment. Runner retains actual evaluated coordinates and HOLD receipt on failed post-evaluation gates; no final export. Output is a disposable isolated cloth review scene, not replacement source.

Exact source topology maps were executed in V8: 2856 -> 2719 lower vertices, 4090 -> 3934 tunic; 12976 triangles, 298 sewing pairs, seven intended boundary loops; 3 negative topology controls rejected. Python bpy runner authored, not executed here (no Blender/bpy). No actual placement, drape, rendered outfit, final seam/closure, historical approval or movement proof. Suggestions #363: execute on one real staged hero, do not restart diagnostics or use a second source; H16 review real assembled static and motion images, no default/merge/deploy.

## Actual PBR material connection (G1.22)

The runner now binds existing pinned flax maps (tunic) and dark wool-like maps (lower) directly in the same cloth review, rather than flat display colors. The default material_root is the sibling wardrobe/materials directory; optionally pass an absolute `material_root` in placement JSON if the exact existing asset tree is staged elsewhere. Six existing blob pins checked, REPEAT and PhysicalRepeat UV, sRGB albedo, Non-Color +Y tangent normal and ORM G/B, images packed into the review blend. Missing or mismatched maps fail closed; no new texture or geometry. The old OBJ remains geometry+UV only; use the review blend material or bind the same maps in the actual assembly. No Blender execution in this session. H01/LEAD reconcile this explicit successor runner pin before executing; unchanged pattern, topology, simulation and weld gates. Suggestions #363: real cloth and material render on existing staged body; avoid new detached variants.
