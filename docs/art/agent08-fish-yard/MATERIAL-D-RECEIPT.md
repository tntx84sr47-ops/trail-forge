# Material D — coastal surface review

Input C 754aa4dc205b597859f3d23942b5228594f7f7a3; glTF blob 9abe8493e54622e9f4c452d7ff2bfd2ae83c911b. Actual V8 executed 6 surface families, 18 128x128 PNGs, base color, packed roughness/metalness and tangent-space normal maps; local wall damp/salt vertex colors. Original geometry, normals, indices and UVs byte-for-byte preserved in buffer prefix. Periodic procedural noise, not photo scans or hand-authored final textures. Vertex tint interpolates coarsely on large walls; normal tangent generation requires importer verification. Self-contained binary GLB with embedded images.

Actual checks:
```json
{
  "triangles": 9840,
  "images": 18,
  "resolution": 128,
  "geometryPrefixIdentical": true,
  "geometryBytesBefore": 678560,
  "geometryBytesAfter": 737200,
  "paintedVertices": 14660,
  "colorRange": [
    167,
    243
  ],
  "pngCRCChecks": 54,
  "normalStats": [
    {
      "name": "plaster-normal",
      "minZ": 0.968627450980392,
      "maxUnitError": 0.004423470589472789
    },
    {
      "name": "stone-normal",
      "minZ": 0.5294117647058822,
      "maxUnitError": 0.006278843038372006
    },
    {
      "name": "clay-normal",
      "minZ": 0.9529411764705882,
      "maxUnitError": 0.004863222591451999
    },
    {
      "name": "wood-normal",
      "minZ": 0.9843137254901961,
      "maxUnitError": 0.004250865111349311
    },
    {
      "name": "woven-normal",
      "minZ": 0.9764705882352942,
      "maxUnitError": 0.004250865111349311
    },
    {
      "name": "wet-normal",
      "minZ": 1,
      "maxUnitError": 0.0002614037425383575
    }
  ],
  "glbBytes": 1668840,
  "errors": 0
}
```

No actual Godot import, official validator, native renderer, physics, device or FPS. No matched D raster yet: prior C preview is not evidence for D. Node reproduction wrapper not executed here. HOLD. Suggestions: compare normal-map on/off with actual engine, assess memory and near-view tiling; retain C; no default integration or deployment.
