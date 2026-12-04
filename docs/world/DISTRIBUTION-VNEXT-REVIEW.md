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

## Budget-matched follow-up
The first .44 density run (above) is NOT recommended as default: 1665–1857 nodes, excess supply. Default now .33, parameterized; same terrain and tests, all pairwise spacing checks passed, closer to old 1235–1374 count. Count matching is not an economy simulation; total HP/drop yield and regeneration still need T37 validation. Do not change live seed or saves.
```json
[
  {
    "seed": 1,
    "mapId": "moontrail",
    "nodes": 1377,
    "land": 246,
    "species": 6,
    "overlaps": 0,
    "p95": 91,
    "fiberP95": 127
  },
  {
    "seed": 1,
    "mapId": "florida",
    "nodes": 1381,
    "land": 246,
    "species": 12,
    "overlaps": 0,
    "p95": 88,
    "fiberP95": 127
  },
  {
    "seed": 7,
    "mapId": "moontrail",
    "nodes": 1271,
    "land": 221,
    "species": 6,
    "overlaps": 0,
    "p95": 96,
    "fiberP95": 137
  },
  {
    "seed": 7,
    "mapId": "florida",
    "nodes": 1274,
    "land": 225,
    "species": 12,
    "overlaps": 0,
    "p95": 96,
    "fiberP95": 137
  },
  {
    "seed": 42,
    "mapId": "moontrail",
    "nodes": 1392,
    "land": 224,
    "species": 6,
    "overlaps": 0,
    "p95": 88,
    "fiberP95": 130
  },
  {
    "seed": 42,
    "mapId": "florida",
    "nodes": 1392,
    "land": 223,
    "species": 12,
    "overlaps": 0,
    "p95": 88,
    "fiberP95": 130
  },
  {
    "seed": 99,
    "mapId": "moontrail",
    "nodes": 1286,
    "land": 224,
    "species": 6,
    "overlaps": 0,
    "p95": 98,
    "fiberP95": 122
  },
  {
    "seed": 99,
    "mapId": "florida",
    "nodes": 1286,
    "land": 221,
    "species": 12,
    "overlaps": 0,
    "p95": 98,
    "fiberP95": 122
  },
  {
    "seed": 12345,
    "mapId": "moontrail",
    "nodes": 1359,
    "land": 260,
    "species": 6,
    "overlaps": 0,
    "p95": 87,
    "fiberP95": 126
  },
  {
    "seed": 12345,
    "mapId": "florida",
    "nodes": 1367,
    "land": 259,
    "species": 12,
    "overlaps": 0,
    "p95": 87,
    "fiberP95": 123
  },
  {
    "seed": 2026,
    "mapId": "moontrail",
    "nodes": 1334,
    "land": 252,
    "species": 6,
    "overlaps": 0,
    "p95": 87,
    "fiberP95": 126
  },
  {
    "seed": 2026,
    "mapId": "florida",
    "nodes": 1339,
    "land": 248,
    "species": 12,
    "overlaps": 0,
    "p95": 86,
    "fiberP95": 126
  },
  {
    "seed": 8080,
    "mapId": "moontrail",
    "nodes": 1292,
    "land": 239,
    "species": 6,
    "overlaps": 0,
    "p95": 92,
    "fiberP95": 126
  },
  {
    "seed": 8080,
    "mapId": "florida",
    "nodes": 1299,
    "land": 242,
    "species": 12,
    "overlaps": 0,
    "p95": 92,
    "fiberP95": 126
  },
  {
    "seed": 98765,
    "mapId": "moontrail",
    "nodes": 1437,
    "land": 223,
    "species": 6,
    "overlaps": 0,
    "p95": 90,
    "fiberP95": 111
  },
  {
    "seed": 98765,
    "mapId": "florida",
    "nodes": 1444,
    "land": 221,
    "species": 12,
    "overlaps": 0,
    "p95": 90,
    "fiberP95": 111
  }
]
```
