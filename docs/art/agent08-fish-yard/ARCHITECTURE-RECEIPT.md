# Fish yard architecture review A

Base previous agent08 head addeaed926587be859aa2d8e35808d8f1ed825c7. Original scene.json unchanged. This is a new independent procedural review mesh, not authored photoreal final art or an exact archaeological reconstruction. No runtime integration.

Contains two roofed buildings with actual door gaps, stone trim, ceiling beams and interior work shelves; four open mortar vats; six hollow-profile amphorae; shade canopy; sorting bench, crates and stone enclosure. Distinct roof heights and material families. The planar raised roof course strips are non-volumetric decoration. Stone band accents are limited and not a complete masonry surface. No UVs/textures, handles, weather shaders, LOD, terrain or collision mesh; use approved modules and avoid duplicating #939. Flat local datum is intentional.

Actual V8 run of build/encode/audit functions (same source saved in build-architecture.mjs):

```json
{
  "triangles": 6024,
  "vertices": 18072,
  "primitives": 39,
  "nodes": 14,
  "bufferBytes": 433728,
  "doors": [
    {
      "id": "west-workshop",
      "checks": 12597,
      "hits": 0
    },
    {
      "id": "east-store",
      "checks": 12597,
      "hits": 0
    }
  ],
  "errors": []
}
```

The door check is a sampled box-volume test, not a physics sweep; no official validator, actual Godot, Node wrapper, renderer or device tested. Generated glTF embeds Float32 positions/normals, flat PBR factors, no indices. Geometry counts are not FPS or draw calls. Need independent import, visual capture, real capsule clearance and texture/material refinement. Reproduce via node data/art-review/agent08-fish-yard/build-architecture.mjs. No main or deployment. Suggestions #363: test both interiors and roof silhouette in actual matched views; address visible detail through approved material atlas, not unbounded separate meshes.
