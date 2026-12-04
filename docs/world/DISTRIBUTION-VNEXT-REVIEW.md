# T36 Distribution vNext — executable proposal
Base 0174c111f5ef24403c3c6c0ddf3196b6dd409503. Standalone design reference, not a production hook. Stable cell RNG/IDs; real polygon regions; footprint spacing; symmetric slope; road, settlement and surface arena exclusions; Florida-specific existing species. Uses exact current terrain/lake functions stripped of TS types, static anchors, not runtime village geometry. Distances on 100m grid, Euclidean, eligibility mask differs from old audit; no direct comparison of walking times. All pairs checked for overlap on 16 configurations. New generator not a save migration. No water fauna/birds, regrowth, pathfinding, economy or physical device test. Radius and 4m road clearance are provisional; adopt only after actual model footprint and terrain/water checks. Results:
```json
[
  {
    "seed": 1,
    "mapId": "moontrail",
    "nodes": 1808,
    "land": 246,
    "species": 6,
    "overlaps": 0,
    "p95": 75,
    "fiberP95": 107,
    "roads": 59
  },
  {
    "seed": 1,
    "mapId": "florida",
    "nodes": 1812,
    "land": 246,
    "species": 12,
    "overlaps": 0,
    "p95": 75,
    "fiberP95": 107,
    "roads": 59
  },
  {
    "seed": 7,
    "mapId": "moontrail",
    "nodes": 1665,
    "land": 221,
    "species": 6,
    "overlaps": 0,
    "p95": 76,
    "fiberP95": 113,
    "roads": 59
  },
  {
    "seed": 7,
    "mapId": "florida",
    "nodes": 1672,
    "land": 225,
    "species": 12,
    "overlaps": 0,
    "p95": 76,
    "fiberP95": 113,
    "roads": 59
  },
  {
    "seed": 42,
    "mapId": "moontrail",
    "nodes": 1826,
    "land": 224,
    "species": 6,
    "overlaps": 0,
    "p95": 72,
    "fiberP95": 102,
    "roads": 59
  },
  {
    "seed": 42,
    "mapId": "florida",
    "nodes": 1828,
    "land": 223,
    "species": 12,
    "overlaps": 0,
    "p95": 72,
    "fiberP95": 102,
    "roads": 59
  },
  {
    "seed": 99,
    "mapId": "moontrail",
    "nodes": 1705,
    "land": 224,
    "species": 6,
    "overlaps": 0,
    "p95": 84,
    "fiberP95": 103,
    "roads": 59
  },
  {
    "seed": 99,
    "mapId": "florida",
    "nodes": 1706,
    "land": 221,
    "species": 12,
    "overlaps": 0,
    "p95": 82,
    "fiberP95": 103,
    "roads": 59
  },
  {
    "seed": 12345,
    "mapId": "moontrail",
    "nodes": 1849,
    "land": 260,
    "species": 6,
    "overlaps": 0,
    "p95": 73,
    "fiberP95": 104,
    "roads": 59
  },
  {
    "seed": 12345,
    "mapId": "florida",
    "nodes": 1857,
    "land": 259,
    "species": 12,
    "overlaps": 0,
    "p95": 71,
    "fiberP95": 104,
    "roads": 59
  },
  {
    "seed": 2026,
    "mapId": "moontrail",
    "nodes": 1783,
    "land": 252,
    "species": 6,
    "overlaps": 0,
    "p95": 73,
    "fiberP95": 110,
    "roads": 59
  },
  {
    "seed": 2026,
    "mapId": "florida",
    "nodes": 1786,
    "land": 248,
    "species": 12,
    "overlaps": 0,
    "p95": 73,
    "fiberP95": 110,
    "roads": 59
  },
  {
    "seed": 8080,
    "mapId": "moontrail",
    "nodes": 1681,
    "land": 239,
    "species": 6,
    "overlaps": 0,
    "p95": 81,
    "fiberP95": 111,
    "roads": 59
  },
  {
    "seed": 8080,
    "mapId": "florida",
    "nodes": 1688,
    "land": 242,
    "species": 12,
    "overlaps": 0,
    "p95": 81,
    "fiberP95": 111,
    "roads": 59
  },
  {
    "seed": 98765,
    "mapId": "moontrail",
    "nodes": 1837,
    "land": 223,
    "species": 6,
    "overlaps": 0,
    "p95": 75,
    "fiberP95": 95,
    "roads": 59
  },
  {
    "seed": 98765,
    "mapId": "florida",
    "nodes": 1844,
    "land": 221,
    "species": 12,
    "overlaps": 0,
    "p95": 75,
    "fiberP95": 95,
    "roads": 59
  }
]
```
Suggestions: WORLD lane integrate after confirming stable IDs/migration. Share harvestable-tree footprints with procedural forest; benchmark server & phone. No existing save rewrite.
