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
