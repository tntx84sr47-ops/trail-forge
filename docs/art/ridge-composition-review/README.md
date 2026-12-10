# Ridge / VISUAL-01 — offline composition blockout

Review only; no new runtime ownership. Existing #375. Seed 42 moontrail v2. Generated four incident road centre lines and pre-carving terrain from pinned source functions; TS annotation stripping, not full createHeightContext (no final river/road carving or lake/story adapter). Eleven reserved envelope proxy buildings, not actual GLBs or granted economic upgrades. Door-facing volumes and sampled pads are not verified collisions or traversable route. No final terraces, market, stable or worker yard modeled. SVG painter-sorted projection of the same triangles, not a game render; possible occlusion artifacts. No full TypeScript/validator/browser/Godot/device run. Import only as isolated design preview. WORLD must validate real terrain, all nearby roads, GLB bounds, actual doors, yard/stable and horse/cart sweep; ART replaces proxies with accepted materials/geometry. Preserve saves, existing Golden fixture, no main or release changes. Suggestions: compare hero-eye views, reserve plazas, integrate existing MARKET-01 and architecture rather than duplicate.

```json
{
  "base": "2ee77438a1297afbc0b66291e5c954e6ae73aebf",
  "seed": 42,
  "sourceBlobs": {
    "shared/terrain.ts": "f1c902b8c9a27ec2808a8ae16ee3f2f4c4b584a8",
    "shared/world/model.ts": "7dbe19c5b80a2ae768836b57a740c6fe7daaba73",
    "shared/world/geom.ts": "a669669bff1f62e4dcddea7c41f161d2e64b5115",
    "shared/world/roads.ts": "780a864ad73791dab001057de0e1c59dbf690cc7",
    "data/terrain-v2.json": "a0b879f80b71148052a0a82f19de7a72dd046b4d",
    "data/world-map.json": "566090decf33fca3904b9d5405588c851125fda9"
  },
  "origin": [
    -585,
    107.0510664012067,
    -415
  ],
  "transform": "world = origin + s*(-120,0,-75)/sqrt(20025) + t*(75,0,-120)/sqrt(20025) + localY",
  "meshes": 16,
  "primitives": 45,
  "triangles": 2074,
  "vertices": 6222,
  "bufferBytes": 149328,
  "receipt": [
    {
      "type": "house",
      "s": -14,
      "t": -6.5,
      "floor": -0.248,
      "range": 0.16,
      "road": "ridge_gate~ridge"
    },
    {
      "type": "market",
      "s": -5,
      "t": -6.5,
      "floor": 0.013,
      "range": 0.191,
      "road": "ridge~mine_entry"
    },
    {
      "type": "forge",
      "s": 2,
      "t": -12,
      "floor": 0.124,
      "range": 0.17,
      "road": "ridge~mine_entry"
    },
    {
      "type": "house",
      "s": 15.5,
      "t": 0,
      "floor": 0.663,
      "range": 0.226,
      "road": "ridge~ridge_west"
    },
    {
      "type": "warehouse",
      "s": -14.5,
      "t": 5,
      "floor": -0.04,
      "range": 0.282,
      "road": "ridge_gate~ridge"
    },
    {
      "type": "hearth",
      "s": -7,
      "t": 1,
      "floor": 0.016,
      "range": 0.076,
      "road": "ridge_gate~ridge"
    },
    {
      "type": "hall",
      "s": 0,
      "t": 15.5,
      "floor": 0.535,
      "range": 0.236,
      "road": "ridge~summit_turn"
    },
    {
      "type": "house",
      "s": 12.5,
      "t": 7.5,
      "floor": 0.697,
      "range": 0.197,
      "road": "ridge~summit_turn"
    },
    {
      "type": "field",
      "s": -4.5,
      "t": -16,
      "floor": -0.119,
      "range": 0.174,
      "road": "ridge~mine_entry"
    },
    {
      "type": "tower",
      "s": -7.5,
      "t": 15,
      "floor": 0.286,
      "range": 0.173,
      "road": "ridge_gate~ridge"
    },
    {
      "type": "palisade",
      "s": 8,
      "t": 3,
      "floor": 0.421,
      "range": 0.11,
      "road": "ridge~ridge_west"
    }
  ]
}
```
