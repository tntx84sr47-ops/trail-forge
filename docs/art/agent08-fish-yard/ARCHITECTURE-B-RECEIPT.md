# Architecture B — exterior relief and textured mesh review

Previous A preserved at 84458493d9fa133e0c6a331f649b87bbd9eb10c9. Same scene footprint, 14 parts, local metres. Recessed selected outward wall faces by 45mm; stone blocks now project 18–38mm above wall face without extending existing footprint. 52 closed triangular-prism clay cover ribs (13 on each slope, 2 slopes per building, 2 buildings); these are long stylized ribs, not individually shaped Roman roof tiles. Dominant-plane UV coordinates in metres, indexed geometry, six families with repeated 32x32 procedural grayscale baseColor modulation and packed roughness (G), metallic zero (B), sampler repeat. No normal maps, physical texture calibration, hand-authored photo textures, full material atlas, archaeological claim or runtime hook.

Actual V8 executed generator and decoded binary audit:
```json
{
  "triangles": 9108,
  "vertices": 18032,
  "primitives": 39,
  "nodes": 14,
  "textureImages": 12,
  "bufferBytes": 631672,
  "minUV": 0.0016975269365460122,
  "normalError": 4.034906420091744e-8,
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
``

A: 6024 triangles, 18072 nonindexed vertices, 433728 buffer bytes. B: 9108 triangles, 18032 indexed vertices, 631672 bytes (+45.6% buffer vs A, not GPU memory). 931038 bytes glTF JSON incl. embedded textures. Internal audit checks decoded geometry, unit normals, UV area, index and byte ranges, bounds and sampled door solids; PNG signature/dimensions checked, not official decoder/CRC yet. Node wrapper authored not run here, no Khronos/Godot/renderer, device or actual collision checks. HOLD promotion. Suggested next: independent PNG decode/CRC and visual review of repeated materials, actual import, camera comparison, improve near-view roof/masonry without excessive geometry; no duplication of #939 or WORLD runtime.
