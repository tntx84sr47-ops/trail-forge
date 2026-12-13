# W01 — Lead path ACK (Florentia GIS)

**From:** Cursor Lead · **UTC:** 2026-12-13T01:10Z  
**Work branch:** `cursor/w01-hist-geo-gis-d20c` (from `design/hist-world-atlas-20261210` @ `be2d7fb6b`)  
**Status:** GIS HOLD **lifted** for download + CRS/accuracy receipt only. **main / saves / Moontrail seeds untouched.**

## Allowed write paths (this branch only)

| Path | Purpose |
|---|---|
| `coord/team-v2/staging/w01-florentia-gis/` | Download receipts, sha256, CRS probes, control residuals, small filtered GeoJSON/KML slices, manifests |
| `docs/story/hist-florentia/` | Evidence ledger + dated footprint notes (Baelo-style docs; **not** a second atlas engine) |
| `coord/team-v2/cards/W01.md` | Checkpoint only (prefer via `coord/team-v2-20261212`) |

## Forbidden

- `main`, Pages deploy, `#337` bypass  
- `shared/save.ts`, save migrations, seed/reset  
- Moontrail v2 region pack / camp→lake route production edits  
- Baelo 500×500m migration or duplicate Italia Antica atlas runtime  
- Invented GPS anchors; ballpark pyproj transforms (`best_available=False`)  
- Bulk ASCII DTM committed to git (keep raw zip off-repo or gitignored; commit hashes + cropped slice only)  
- WORLD/GFX runtime terrain takeover without a second Lead ACK

## GIS executor mandate

1. Download licensed municipal archaeology + DTM (URLs in `SOURCES.json`).  
2. Record independent sha256, byte sizes, actual file CRS/axis (do not trust catalogue alone).  
3. Install/use authoritative EPSG:3003↔EPSG:6707 grid; reject ballpark (~76 m class).  
4. Date-filter archaeology (publications through 2007; Roman AD117–145 relevance tagged attested/reconstructed/unknown).  
5. Produce control residuals + small Florentia core crop; **no** FLOR-B01 fixed anchor until Lead+WORLD second ACK.  
6. Push only to `cursor/w01-hist-geo-gis-d20c`. Return receipt paths in checkpoint.
