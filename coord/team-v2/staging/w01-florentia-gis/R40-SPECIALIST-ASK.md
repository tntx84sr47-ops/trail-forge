# R40 specialist ask (Lead — staging only)

**UTC:** 2026-12-13T10:25Z  
**Branch:** `cursor/w01-hist-geo-gis-d20c`  
**Gate:** FLOR-B01 GPS anchor remains **NOT** approved until this is resolved.

## What is missing
PROJ grid `35160622_47161840_R40_F00.gsb` (Italy R40) for accurate EPSG:3003 ↔ EPSG:6707.

Without it, 3003→6707 residuals are **~76 m** ballpark — **REJECT** for geographic placement.

## Already probed (absent)
- `cdn.proj.org` `it_ign_R40*`
- OSGeo/PROJ-data `it_ign/` (directory absent on master)
- Regione Toscana Geoscopio / TINITALY CDN paths (404/DNS)
- Local PROJ datadir: no R40 grids
- `igmi.org` unreachable from agent network

Artifacts: `R40-CDN-PROBE-20261213.json`, `R40-VENDOR-PROBE2-20261213.json`, `R40-PROJDATA-PROBE-20261213.json`.

## Ask for specialist / owner
1. Licensed or open install path for `35160622_47161840_R40_F00.gsb` (or successor).
2. Confirm PROJ `network=ON` / vendor CDN that serves Italian grids.
3. After install: re-run `crs_probe.json` residuals; only then consider FLOR-B01 local origin.

## Non-goals until then
- No GPS anchor on main/saves/Baelo/Moontrail
- Design-only overlays (exclusions/approach) stay movable AD130 fiction

## crs_probe residual echo

```json
{
  "utc": "2026-12-13T01:02:05.561312+00:00",
  "crs": {
    "archaeology_prj_authority": "EPSG:3003",
    "archaeology_prj_name": "Monte Mario / Italy zone 1",
    "archaeology_axis": "Easting, Northing",
    "dtm_declared": "EPSG:6707 RDN2008 / UTM zone 32N",
    "dtm_crs_axis_epsg": "Northing, Easting (N/E)",
    "dtm_file_header_axis": "X=Easting, Y=Northing",
    "transform_3003_6707_best_available": false,
    "missing_grid": "35160622_47161840_R40_F00.gsb",
    "grid_direct_download": false,
    "grid_open_license": false,
    "grid_install_status": "NOT_INSTALLED \u2014 proj CDN reports not open_license/direct_download; REJECT placement",
    "ballpark_pipeline": "proj=pipeline step inv proj=tmerc lat_0=0 lon_0=9 k=0.9996 x_0=1500000 y_0=0 ellps=intl step proj=utm zone=32 ellps=GRS80 step proj=axisswap order=2,1",
    "control_residuals_ballpark_vs_wgs_bridge_m": [
      {
        "name": "duomo_approx",
        "epsg3003_EN": [
          1681587.63,
          4848772.2
        ],
        "ballpark_6707_EN": [
          681579.251,
          4848683.699
        ],
        "wgs_bridge_6707_EN": [
          681557.247,
          4848756.389
        ],
        "delta_E_m": 22
```

## Lead residual note
Lead residual echoes continue through **ex** on hist-geo only. R40 still HOLD — specialist path required. No main GIS. No Pages.
