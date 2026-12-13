# W01 Florentia GIS — download + CRS receipt

**UTC:** 2026-12-13T01:15Z  
**Branch:** `cursor/w01-hist-geo-gis-d20c`  
**Lead ACK:** `LEAD-PATH-ACK.md` (HOLD lifted for download + CRS/accuracy only)  
**Passes:** Lead direct download @ 01:12Z + W01 GIS executor confirm (same sha256s)  
**FLOR-B01 GPS anchor:** **NO** — movable AD130 design only until second Lead ACK. Placement **REJECTED** (missing R40 grid).

## Downloads (one careful retry each)

| URL | HTTP | Bytes | Independent sha256 | Notes |
|---|---:|---:|---|---|
| `https://datigis.comune.fi.it/shp/scavi_archeologici.zip` | **200** | 2 526 290 | `d16a6e32086ae1b7c3244fc0e8ff4ec55ce787aa22f147f5af21f687f8bc20e7` | Size matches archive; SHA1=`c1eadf14ee0359c7c7871b74113610a1a0500b34` = catalogue hash |
| `https://datigis.comune.fi.it/kml/scavi_archeologici.kmz` | **200** | 1 896 371 | `ad3271061ae024b4bd8dc41a58132379438f3e40b81c956eaacb5f5880535433` | SHA1=`a736cc9ac924cde7464ce057dd013c96f6c82752` = catalogue hash |
| `https://datigis.comune.fi.it/grid/MDT_LIDAR_2023_ASCII.zip` | **200** | 922 675 701 | `0b9cf01ac0a194b65f3270230d59a055bf154d6665f1e1af03382e57b53db66d` | **Off-repo**; **not** committed |
| `https://opendata.comune.fi.it/page_dataset_show?id=92dd6b30-72eb-48e1-bd1d-d0b5219d8479` | **000** | 0 | — | SSL connect timeout once (no spam) |
| `https://opendata.comune.fi.it/index.php/page_dataset_show?id=dtm-lidar-2023` | **000** | 0 | — | SSL connect timeout once |
| `https://dati.toscana.it/dataset/dtm-lidar-2023` | **200** | 46 809 | — | Meta page reachable |

**Prior DNS exit6 / HTTP000 on `datigis.comune.fi.it`:** cleared this run.

## Observed CRS

- **Archaeology SHP `.prj`:** `Monte Mario / Italy zone 1` **EPSG:3003** (AUTHORITY confirmed). Axes Easting/Northing metres. Embedded `TOWGS84[-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68]`. Copy: `scavi_aree.prj.txt`.
- Layers: `scavi_aree` 172 · `scavi_linee` 7896 · `scavi_punti` 148.
- DBF: `crono_iniz` / `crono_fin` are **modern excavation years**, not Roman AD117–145 dates. Catalogue publications **through 2007**.
- **DTM ASC header** (`32_681000_4848000.ASC` / `…4848500…`): `CELLSIZE 0.500`, `XLLCENTER`/`YLLCENTER` → file **X=Easting Y=Northing**. Declared **EPSG:6707** axis order is **N/E**. Tile naming `32_{E_SW}_{N_SW}.ASC` (500 m).

## Transform accuracy gate

| Pipeline | `best_available` | Result |
|---|---|---|
| EPSG:3003 → 4326 | True | OK for inspection GeoJSON only |
| EPSG:4326 → 6707 | True | OK |
| EPSG:3003 → 6707 | **False** | missing grid `35160622_47161840_R40_F00.gsb` |
| Grid install | — | PROJ: `direct_download=False`, `open_license=False`; not on open CDN |
| Control residuals | — | ballpark vs WGS84 bridge **~75.94–75.95 m** (`crs_probe.json`) |

**REJECT** ballpark for FLOR-B01 geographic anchor. No invented offset.

## Florentia-core crops (staging)

| File | CRS | Features | Role |
|---|---|---:|---|
| `scavi_aree_florentia_core.geojson` | EPSG:4326 (inspection) | 171 | Lead pass — aree bbox |
| `slices/scavi_aree_florentia_core_epsg3003.geojson` | **EPSG:3003 native** | 147 | Executor — tight core polys (not reprojected) |
| `slices/scavi_punti_florentia_core_epsg3003.geojson` | EPSG:3003 | 129 | Points |
| `slices/scavi_archeologici_florentia_core_epsg3003.geojson` | EPSG:3003 | 276 | Combined aree+punti |

Native-3003 filter bbox: E `[1681100,1682200]` N `[4848200,4849400]`. All tagged `epoch_tag=unknown` + publication-through-2007.  
`scavi_linee`: 7813 intersect core — **omitted** from git (size). Counts in `crs_probe.json`.

DTM tile IDs (~11.25E, 43.77N): `dtm_florentia_core_tile_ids.json` (30 tiles) and `dtm-tiles-florentia-core.json` (Lead ±1.5 km list).

## Anchor decision

**FLOR-B01 geographic anchor: NOT approved.** Remains movable AD130 design.  
Baelo / main / saves / Moontrail: untouched.

## Egress blockers

- `datigis.comune.fi.it`: OK this run.
- `opendata.comune.fi.it` catalogues: SSL timeout (documented once).
- Authoritative IGMI R40 grid: not freely installable via PROJ CDN.

## Next (second Lead ACK gate)

1. Install open/vendor R40 grid and re-measure residuals.  
2. Date/typology filter for Roman-period relevance (attested/reconstructed/unknown).  
3. Then propose local origin + exclusion polygons for W02.

## R40 CDN probe (2026-12-13 Lead)

- Probed `cdn.proj.org` for `it_ign_R40*` — **404 / absent**.
- Local PROJ datadir: **no R40 grids**.
- `igmi.org` unreachable (HTTP000) from this agent network.
- **Gate unchanged:** missing `35160622_47161840_R40_F00.gsb` → placement REJECT (~75.95 m ballpark).
- Artifact: `R40-CDN-PROBE-20261213.json`.
- FLOR-B01 GPS still **NOT** approved.

## R40 vendor probe 2 (2026-12-13 Lead)

Extended CDN/vendor path sweep (Regione Toscana Geoscopio DTM/R40, geoportale.regione.toscana, TINITALY):
- All candidates **404 / DNS fail / absent**.
- Artifact: `R40-VENDOR-PROBE2-20261213.json`.
- Gate unchanged: missing `35160622_47161840_R40_F00.gsb` → FLOR-B01 GPS **NOT** approved (~76m ballpark REJECT).

## R40 PROJ-data / cdn.proj probe 3 (2026-12-13 Lead)

- `cdn.proj.org/it_ign_R40.{json,tif}` → **404**
- `OSGeo/PROJ-data` `it_ign/` path → **404** (directory absent on master)
- jsDelivr / raw.githubusercontent / media.githubusercontent mirrors → **404**
- Artifact: `R40-PROJDATA-PROBE-20261213.json`
- Gate unchanged: FLOR-B01 GPS **NOT** approved.

## Roman relevance triage fix (2026-12-13 Lead)

**Bug:** punti slice keyed only `localizzaz` (aree field) → 129/129 `unknown`.
**Fix:** triage `luogo` + `definizion` + `descrizion` for punti; keep `localizzaz` for aree.

| Class | Aree | Punti | Combined |
|---|---:|---:|---:|
| later_overlay | 49 | 24 | 73 |
| attested_roman_context | 15 | 73 | 88 |
| reconstructed_candidate | 21 | 12 | 33 |
| unknown | 86 | 20 | 106 |

Still **not** dating / not a GPS anchor. R40 HOLD. Artifact: `roman_relevance_triage.json` + retagged punti slice.

## FLOR-B01 design exclusion / approach overlays (2026-12-13 Lead)

Keyword-derived **design-only** polygons from Florentia-core aree (EPSG:4326 inspection):
- Exclusions (later_overlay): **49** → `slices/flor_b01_design_exclusions_later_overlay.geojson`
- Approach interests (attested keywords): **15** → `slices/flor_b01_design_approach_interests.geojson`

**Not** a geographic anchor. R40 still missing. FLOR-B01 GPS **NOT** approved. Baelo/main/saves untouched.

## Design overlay summary (2026-12-13 Lead)

Artifact: `FLOR-B01-DESIGN-OVERLAY-SUMMARY.json` — bbox + top locations for exclusion/approach overlays.
Still **not** a GPS anchor. R40 HOLD.

## Specialist ask (2026-12-13 Lead)

See `R40-SPECIALIST-ASK.md` — licensed/open R40 grid install path needed. Gate unchanged.

## Approach checklist (2026-12-13 Lead)

See `FLOR-B01-APPROACH-CHECKLIST.json` — design-only; GPS still NOT approved.

## Triage×chronology cross-check (2026-12-13 Lead)

See `TRIAGE-CHRONOLOGY-CROSSCHECK.json`.

## Next actions board (2026-12-13 Lead)

See `W01-NEXT-ACTIONS.json`.
