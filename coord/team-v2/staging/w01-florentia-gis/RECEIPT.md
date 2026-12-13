# W01 Florentia GIS — download + CRS receipt

<<<<<<< HEAD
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
=======
**Executor:** Cursor W01 GIS · **UTC:** 2026-12-13T01:05Z  
**Work branch:** `cursor/w01-hist-geo-gis-d20c`  
**Lead ACK:** `LEAD-PATH-ACK.md` (HOLD lifted for download + CRS/accuracy only)  
**FLOR-B01 GPS anchor:** **NO** — movable design only until second Lead ACK. Placement **REJECTED** (missing R40 grid).

## Downloads (one careful retry each)

| URL | HTTP | Bytes | Exit | Independent sha256 | Notes |
|---|---:|---:|---|---|---|
| `https://datigis.comune.fi.it/shp/scavi_archeologici.zip` | **200** | 2 526 290 | 0 | `d16a6e32086ae1b7c3244fc0e8ff4ec55ce787aa22f147f5af21f687f8bc20e7` | Matches archive fallback size; SHA1=`c1eadf14ee0359c7c7871b74113610a1a0500b34` matches catalogue hash |
| `https://datigis.comune.fi.it/kml/scavi_archeologici.kmz` | **200** | 1 896 371 | 0 | `ad3271061ae024b4bd8dc41a58132379438f3e40b81c956eaacb5f5880535433` | SHA1=`a736cc9ac924cde7464ce057dd013c96f6c82752` matches catalogue hash |
| `https://datigis.comune.fi.it/grid/MDT_LIDAR_2023_ASCII.zip` | **200** | 922 675 701 | 0 | `0b9cf01ac0a194b65f3270230d59a055bf154d6665f1e1af03382e57b53db66d` | **Off-repo only** (`/tmp/w01-florentia-gis/downloads/`); **not** committed |
| `https://opendata.comune.fi.it/page_dataset_show?id=92dd6b30-72eb-48e1-bd1d-d0b5219d8479` | **000** | 0 | 28 | — | SSL connect timeout (single attempt; no spam) |
| `https://opendata.comune.fi.it/index.php/page_dataset_show?id=dtm-lidar-2023` | **000** | 0 | 28 | — | SSL connect timeout (single attempt) |
| `https://dati.toscana.it/dataset/dtm-lidar-2023` | **200** | 46 809 | 0 | — | Meta page reachable |

**Prior DNS exit6 / HTTP000 on `datigis.comune.fi.it`:** cleared this run (DNS ~5 s cold then OK; downloads succeeded).

## Archaeology D.6407 — CRS observed

- SHP `.prj` authority: **EPSG:3003** (`Monte Mario / Italy zone 1`).
- Axis: **Easting, Northing** (metres). Embedded `TOWGS84[-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68]`.
- Layers: `scavi_aree` (172 polys), `scavi_linee` (7896 lines), `scavi_punti` (148 points).
- DBF attributes: `gid`, `crono_iniz`, `crono_fin`, `direttore`, `localizzaz`, `tipo_scavo`, `ubicazione` — **excavation years**, not Roman AD chronology.
- Catalogue publication window: **through 2007** (filter noted on every exported feature).
- Epoch tags on slice: all `epoch_tag=unknown` (no Roman period field in source).

### Florentia-core staging slice (EPSG:3003 native — **not** reprojected)

BBox (tight historic/Roman-city buffer): E `[1681100, 1682200]` N `[4848200, 4849400]`.

| File | Features | Role |
|---|---:|---|
| `slices/scavi_aree_florentia_core_epsg3003.geojson` | 147 | Area footprints |
| `slices/scavi_punti_florentia_core_epsg3003.geojson` | 129 | Point finds/locations |
| `slices/scavi_archeologici_florentia_core_epsg3003.geojson` | 276 | Combined aree+punti |

`scavi_linee`: **7813** features intersect core bbox — full polylines **omitted** from git (too large). Counts recorded here only.

## DTM D.7683 — CRS / tiles observed

- Declared CRS: **EPSG:6707** (RDN2008 / UTM zone 32N).
- EPSG axis order: **Northing, Easting (N/E)**.
- ASCII header (`32_681000_4848000.ASC`): `XLLCENTER`/`YLLCENTER` → file stores **X=Easting, Y=Northing**; `CELLSIZE=0.5`, 1000×1000 cells per 500 m tile.
- Tile naming: `32_{eastingSW}_{northingSW}.ASC`.
- Historic centre ~11.25E, 43.77N ≈ **E681557 N4848756** (UTM32N metres via WGS84 bridge — **not** an FLOR-B01 anchor).
- Core tile IDs (30): see `dtm_florentia_core_tile_ids.json`.
- Full 880 MiB zip + ASC grids: **not committed**.

## CRS accuracy EPSG:3003 ↔ EPSG:6707

| Check | Result |
|---|---|
| `TransformerGroup(3003, 6707).best_available` | **False** |
| Required grid | `35160622_47161840_R40_F00.gsb` |
| Grid install | **NOT_INSTALLED** — PROJ metadata: `direct_download=False`, `open_license=False`; not on `cdn.proj.org` under open terms |
| Available fallback | Ballpark geographic offset only |
| Control residuals (ballpark vs WGS84 bridge) | **~75.94–75.95 m** horizontal (see `crs_probe.json`) |
| Verdict | **REJECT placement** — do not invent offset / do not use ballpark for FLOR-B01 |

## Egress blockers

- Unrestricted egress policy this pod; `datigis.comune.fi.it` **worked**.
- `opendata.comune.fi.it` catalogue HTML: **SSL timeout** once each — documented, not retried.
- Authoritative IGMI R40 grid: **not freely installable** via PROJ CDN this run.

## What was pushed (this branch)

- `RECEIPT.md` (this file)
- `hashes.json`
- `crs_probe.json`
- `dtm_florentia_core_tile_ids.json`
- `slices/*.geojson` (aree, punti, combined)
- `docs/story/hist-florentia/EVIDENCE.md`
- staging `.gitignore` for bulk DTM/SHP drops
>>>>>>> e998c2d03 (w01: Florentia GIS receipt — municipal downloads, hashes, REJECT R40 placement)
