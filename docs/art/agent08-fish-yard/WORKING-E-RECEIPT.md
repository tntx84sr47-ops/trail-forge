# Working yard E — review only

Base D e0045c6188598da6ca1730ac7a1050e9e2bc9774; exact GLB blob 02013f6417b27ae394087861db857e46b0f35edf. Added low flagstone strips, worn work aprons, rope coil, sorting trays with schematic fish, crate ties, canopy rack, vat-rim residue. Elevated items on already occupied footprints. Flat local datum, not real terrain or collision. Previous geometry and material bytes unchanged. Artistic review only, not historic reconstruction.

Actual V8 generation and binary decoded audit:
```json
{
  "oldTriangles": 9840,
  "newTriangles": 9150,
  "totalTriangles": 18990,
  "newVertices": 18670,
  "newPrimitives": 13,
  "pavers": 311,
  "apron": 7,
  "maxPaverHeight": 0.03297169587620806,
  "paverBoundsOverlaps": 0,
  "routeSamples": 3460,
  "addedBoxHits": 0,
  "minAddedBoxClearance": 1.7561605849124384,
  "normalErr": 4.01656479187551e-8,
  "minUV": 0.00019759301358135417,
  "originalBufferPrefixIdentical": true,
  "errors": []
}
```
Route checks sample new box footprints only; ropes/fish not included in box test, low paving separately bounded. No physical capsule sweep or terrain fitting.

Actual matched CPU D/E (left D, right E), 480x300 each; fixed lighting and software renderer from C/D:
```json
[
  {
    "view": "shore-entry",
    "changed": 8930,
    "old": 22652,
    "new": 31411,
    "newObjects": {
      "yard-flagstone-strips": 8744,
      "yard-work-aprons": 15
    }
  },
  {
    "view": "sorting-work",
    "changed": 1454,
    "old": 24656,
    "new": 25308,
    "newObjects": {
      "canopy-work-rack": 185,
      "vat-rim-residue": 4,
      "yard-flagstone-strips": 411,
      "yard-work-aprons": 80,
      "shore-sorting-tools": 789
    }
  },
  {
    "view": "yard-side",
    "changed": 728,
    "old": 59353,
    "new": 59744,
    "newObjects": {
      "canopy-work-rack": 344,
      "vat-rim-residue": 170,
      "yard-work-aprons": 47
    }
  }
]
```

No actual Godot import, Khronos validation, physics, terrain, GPU/Metal or device FPS. Node wrapper authored but not executed under Node. Stylized pavers and schematic props. HOLD. Suggestions #363: use approved WORLD terrain and materials, fit pavers to height, test actual traversal and optimize LOD/instancing, actual engine images before promotion. No main/deployment.
