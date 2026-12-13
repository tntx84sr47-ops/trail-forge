# W01 Florentia GIS — download + CRS receipt

**UTC:** 2026-12-13T01:12Z  
**Branch:** `cursor/w01-hist-geo-gis-d20c`  
**Executor:** Cursor Lead (network OK on this pod; prior DNS failures cleared)

## Downloads (HTTP 200)

| File | Bytes | sha256 |
|---|---:|---|
| `scavi_archeologici.zip` | 2 526 290 | `d16a6e32086ae1b7c3244fc0e8ff4ec55ce787aa22f147f5af21f687f8bc20e7` |
| `scavi_archeologici.kmz` | 1 896 371 | `ad3271061ae024b4bd8dc41a58132379438f3e40b81c956eaacb5f5880535433` |
| `MDT_LIDAR_2023_ASCII.zip` | 922 675 701 | `0b9cf01ac0a194b65f3270230d59a055bf154d6665f1e1af03382e57b53db66d` |

SHP/KMZ byte sizes match archive catalogue. Independent sha256 recorded in `hashes.json`. **DTM zip not committed.**

## Observed CRS

- **Archaeology SHP `.prj`:** `Monte Mario / Italy zone 1` **EPSG:3003** (AUTHORITY confirmed). Axes Easting/Northing metres.
- **DTM ASC header sample** `32_681000_4848500.ASC`: `CELLSIZE 0.500`, `XLLCENTER 681000.250`, `YLLCENTER 4848500.250` → matches **EPSG:6707** UTM32N metre grid (N/E centres). Modern 2023 LiDAR.

## Transform accuracy gate

| Pipeline | `best_available` | Result |
|---|---|---|
| EPSG:3003 → 4326 | True | OK for inspection GeoJSON |
| EPSG:4326 → 6707 | True | OK |
| EPSG:3003 → 6707 | **False** | missing grid `35160622_47161840_R40_F00.gsb` |
| Control @ 11.255E,43.770N | — | ballpark residual **~75.95 m** vs 4326 bridge |

**REJECT** ballpark for FLOR-B01 geographic anchor. Need authoritative R40 grid before archaeology↔DTM placement.

## Florentia core crop

- Filter: WGS84 bbox ≈ 11.23–11.28 E, 43.755–43.785 N on `scavi_aree` centroids.
- **171** area features → `scavi_aree_florentia_core.geojson` (EPSG:4326 inspection only).
- `crono_iniz` / `crono_fin` are **modern excavation years**, not Roman AD117–145 surface dates. Tag: `unknown_pending_date_filter` / typology review required.
- DTM tiles covering centre (sample): `32_679500_*` … `32_682500_*` around E681000 N4848500 (49 tiles in ±1.5 km window listed in receipt push notes).

## Anchor decision

**FLOR-B01 geographic anchor: NOT approved.** Remains movable AD130 design.  
Baelo pilot unchanged. No main/saves/Moontrail edits.

## Next (second Lead ACK gate)

1. Install open R40 grid (or vendor-licensed equivalent) and re-measure residuals.  
2. Date/typology filter of scavi for Roman-period relevance (attested/reconstructed/unknown).  
3. Then propose local origin + exclusion polygons for W02.
