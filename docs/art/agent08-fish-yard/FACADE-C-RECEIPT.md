# Facade C — actual review geometry and CPU comparison

B preserved. C adds five window/vent openings plus two retained door openings, actual wall gaps, timber/stone jamb and sill details, visible roof fascia and corner accents. Existing footprint and layout unchanged; no claim of historical reconstruction. Actual internal decoded geometry report:
```json
{
  "triangles": 9840,
  "vertices": 19360,
  "primitives": 39,
  "nodes": 14,
  "textureImages": 12,
  "bufferBytes": 678560,
  "minUV": 0.0016975260259215474,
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
```
Opening sampled box volume: 70320 points, 0 intersections; per-opening: [{"id":"workshop-west-window","n":5700,"hits":0},{"id":"workshop-entry","n":22275,"hits":0},{"id":"workshop-yard-window-a","n":5940,"hits":0},{"id":"workshop-yard-window-b","n":5130,"hits":0},{"id":"store-west-vent","n":4275,"hits":0},{"id":"store-entry","n":22275,"hits":0},{"id":"store-east-vent","n":4725,"hits":0}]. Not a capsule or engine physics check. Matched 3 camera CPU render B/C, same settings as raster A/B:
```json
{
  "views": [
    {
      "id": "workshop-facade",
      "eye": [
        -14.5,
        1.65,
        -4.8
      ],
      "target": [
        -14.5,
        1.85,
        4
      ]
    },
    {
      "id": "yard-side",
      "eye": [
        -4,
        1.65,
        1
      ],
      "target": [
        -13.2,
        1.8,
        7
      ]
    },
    {
      "id": "store-front",
      "eye": [
        12,
        1.65,
        -6.7
      ],
      "target": [
        13,
        2,
        3
      ]
    }
  ],
  "results": [
    {
      "id": "workshop-facade",
      "before": {
        "inputTriangles": 9108,
        "submitted": 4468,
        "clipped": 0,
        "covered": 57096,
        "coverage": 0.3965,
        "objectPixels": {
          "west-workshop": 44925,
          "west-shelter": 9172,
          "north-pier-left": 18,
          "north-wall-west": 1107,
          "vat-east-b": 146,
          "vat-west-b": 58,
          "vat-west-a": 1670
        }
      },
      "after": {
        "inputTriangles": 9840,
        "submitted": 4796,
        "clipped": 0,
        "covered": 57104,
        "coverage": 0.39655555555555555,
        "objectPixels": {
          "west-workshop": 44933,
          "west-shelter": 9172,
          "north-pier-left": 18,
          "north-wall-west": 1107,
          "vat-east-b": 146,
          "vat-west-b": 58,
          "vat-west-a": 1670
        }
      },
      "changed": 4846
    },
    {
      "id": "yard-side",
      "before": {
        "inputTriangles": 9108,
        "submitted": 2141,
        "clipped": 8,
        "covered": 59320,
        "coverage": 0.41194444444444445,
        "objectPixels": {
          "west-workshop": 33385,
          "west-shelter": 772,
          "north-wall-west": 3368,
          "vat-west-b": 1308,
          "vat-west-a": 20487
        }
      },
      "after": {
        "inputTriangles": 9840,
        "submitted": 2329,
        "clipped": 8,
        "covered": 59353,
        "coverage": 0.4121736111111111,
        "objectPixels": {
          "west-workshop": 33418,
          "west-shelter": 772,
          "north-wall-west": 3368,
          "vat-west-b": 1308,
          "vat-west-a": 20487
        }
      },
      "changed": 5461
    },
    {
      "id": "store-front",
      "before": {
        "inputTriangles": 9108,
        "submitted": 4455,
        "clipped": 0,
        "covered": 48531,
        "coverage": 0.3370208333333333,
        "objectPixels": {
          "east-store": 39745,
          "north-pier-left": 361,
          "north-wall-west": 1880,
          "amphora-stack": 6545
        }
      },
      "after": {
        "inputTriangles": 9840,
        "submitted": 4783,
        "clipped": 0,
        "covered": 48543,
        "coverage": 0.33710416666666665,
        "objectPixels": {
          "east-store": 39757,
          "north-pier-left": 361,
          "north-wall-west": 1880,
          "amphora-stack": 6545
        }
      },
      "changed": 5890
    }
  ]
}
```
For each camera reconstruct PNG by concatenating part1.b64+part2.b64 and base64-decoding (if HTML available open directly). Left B, right C. Source builder can regenerate C; Node wrapper not executed here. Actual V8 generator and renderer run. No actual Godot, official validator, normal maps, game runtime, terrain or device. HOLD. Suggestions: prioritize visually authored material and actual scene integration; near facade still regular and plain; do not infer visual approval from pixel changes.
