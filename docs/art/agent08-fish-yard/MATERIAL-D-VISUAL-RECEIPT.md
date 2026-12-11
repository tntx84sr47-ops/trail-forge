# Material D matched CPU review

Exact C/D blobs: 9abe8493e54622e9f4c452d7ff2bfd2ae83c911b / 02013f6417b27ae394087861db857e46b0f35edf. Actual V8 decode of saved GLB (not generator-only); same cameras, lighting and geometry. 480x300 each, left C/right D. D normal map sampled in tangent basis computed per triangle using UV derivatives; normalized vertex colors interpolated. Approximate CPU shader, not Godot PBR, no mip filtering, no actual device. D normal map disabled control additionally rendered. 

```json
[
  {
    "view": "yard-side",
    "changed": 37177,
    "normalChanged": 2620,
    "meanAbsChannel": 6.449622685185185,
    "normalMeanAbsChannel": 0.2989351851851852,
    "coverageC": 59353,
    "coverageD": 59353
  },
  {
    "view": "store-front",
    "changed": 24221,
    "normalChanged": 3111,
    "meanAbsChannel": 4.514655092592593,
    "normalMeanAbsChannel": 0.5201458333333333,
    "coverageC": 48543,
    "coverageD": 48543
  }
]
```

Images show more mottled darker surfaces and stronger localized texture but still rectangular buildings and stylized roofs, flat ground, no live world. HOLD. Actual native import and authored architectural work still needed. Reproduce with node wrapper (wrapper not separately executed). Suggestions #363: avoid adding polygons solely for texture; evaluate actual engine material lighting and composition, ground/props and roof silhouette next.