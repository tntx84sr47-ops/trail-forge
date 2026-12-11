# Matched CPU raster A/B — not a game screenshot

Input head 86fc0c418700038704ec03b51521a8c074198d72; A blob d9a2f9528954eb5f4e2e22dc4df59e81120db664, B blob 7ddfbe30d8faeb81248aafddb31ee6eaabf9cef3; exact scene camera views from scene.json. Actual V8 execution of saved glTF decoding, near clipping, backface culling, perspective-correct interpolation, Z-buffer, approximate direct diffuse/specular and 512px directional shadow map, nearest repeated PNG texture sampling. Fixed 480x300, 55deg vertical FOV, same lighting and flat review ground for all four. No tone-mapped engine PBR, terrain, ambient occlusion, normal maps or runtime scene. Pixel coverage counts visible object surfaces only; counts do not imply visual acceptance, frame time or device performance.

```json
[
  {
    "name": "shore-reveal-a",
    "inputTriangles": 6024,
    "submitted": 3022,
    "clipped": 0,
    "covered": 22629,
    "coverage": 0.15714583333333335,
    "objectPixels": {
      "east-store": 12726,
      "west-workshop": 3430,
      "north-pier-right": 252,
      "north-pier-left": 252,
      "north-wall-east": 483,
      "north-wall-west": 2080,
      "amphora-stack": 1202,
      "vat-east-b": 133,
      "vat-west-b": 190,
      "vat-east-a": 871,
      "vat-west-a": 1010
    }
  },
  {
    "name": "shore-reveal-b",
    "inputTriangles": 9108,
    "submitted": 4604,
    "clipped": 0,
    "covered": 22647,
    "coverage": 0.15727083333333333,
    "objectPixels": {
      "east-store": 12756,
      "west-workshop": 3432,
      "north-pier-right": 224,
      "north-pier-left": 224,
      "north-wall-east": 504,
      "north-wall-west": 2101,
      "amphora-stack": 1202,
      "vat-east-b": 133,
      "vat-west-b": 190,
      "vat-east-a": 871,
      "vat-west-a": 1010
    },
    "diff": {
      "pixelsOver30": 16760,
      "meanAbsChannel": 2.5466689814814814
    }
  },
  {
    "name": "cross-yard-reveal-a",
    "inputTriangles": 6024,
    "submitted": 3000,
    "clipped": 6,
    "covered": 42945,
    "coverage": 0.29822916666666666,
    "objectPixels": {
      "west-workshop": 30787,
      "east-store": 6907,
      "north-pier-left": 274,
      "north-pier-right": 366,
      "north-wall-west": 521,
      "north-wall-east": 494,
      "amphora-stack": 433,
      "vat-east-b": 260,
      "vat-east-a": 1171,
      "vat-west-b": 14,
      "vat-west-a": 1718
    }
  },
  {
    "name": "cross-yard-reveal-b",
    "inputTriangles": 9108,
    "submitted": 4568,
    "clipped": 6,
    "covered": 42706,
    "coverage": 0.29656944444444444,
    "objectPixels": {
      "west-workshop": 30568,
      "east-store": 6842,
      "north-pier-left": 252,
      "north-pier-right": 366,
      "north-wall-west": 541,
      "north-wall-east": 511,
      "amphora-stack": 433,
      "vat-east-b": 260,
      "vat-east-a": 1171,
      "vat-west-b": 17,
      "vat-west-a": 1745
    },
    "diff": {
      "pixelsOver30": 34879,
      "meanAbsChannel": 5.606861111111111
    }
  }
]
```

Actual output retained in four HTML files with embedded PNGs. Open locally in browser if GitHub does not render HTML; reproduce with node data/art-review/agent08-fish-yard/software-render-ab.mjs (wrapper not run under Node here; V8 functions executed). No actual Godot installed in available local container; do not assert native import. Suggestions: retain exact matched cameras, require actual importer/culling and engine lighting evidence, examine repetitive tile/masonry, ground transitions and foreground props, no deployment.
