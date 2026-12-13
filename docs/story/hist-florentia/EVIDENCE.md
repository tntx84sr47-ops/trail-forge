# hist-florentia — evidence ledger (W01)

**Branch:** `cursor/w01-hist-geo-gis-d20c`  
**Epoch (proposed canon):** 117–145 CE · FLOR-B01 design snapshot AD130 (**movable**, not surveyed)

## GIS receipts

Primary download/CRS receipt:  
`coord/team-v2/staging/w01-florentia-gis/RECEIPT.md`

| Dataset | Licence | Native CRS | Staging |
|---|---|---|---|
| Comune FI archaeology D.6407 | CC BY 4.0 | EPSG:3003 | `…/slices/*_epsg3003.geojson` |
| Comune FI DTM LiDAR 2023 D.7683 | CC BY 4.0 | EPSG:6707 (file X=E Y=N) | tile IDs + zip sha256 only |

## Dating / tags

- Municipal archaeology catalogue: publications **through 2007**.
- Source DBF `crono_*` = modern excavation years → exported features tagged `epoch_tag=unknown` until a Roman-period attribution pass.
- Modern LiDAR DTM is a **base surface only**; Roman surface correction is a separate layer (not in this receipt).

## Roman relevance triage (2026-12-13T01:20Z)

Keyword triage on `localizzaz` → `roman_relevance` in  
`coord/team-v2/staging/w01-florentia-gis/slices/*_roman_tagged.geojson`  
and summary `…/roman_relevance_triage.json`.

| Class | Count (aree+punti) | Meaning |
|---|---:|---|
| attested_roman_context | 15 | Near named Roman monuments in secondary lit |
| reconstructed_candidate | 22 | Cardo/decumanus street names (topology only) |
| later_overlay | 50 | Medieval/Renaissance fabric — exclude as Roman ground truth |
| unknown | 189 | Needs specialist read |

**Not** surveyed AD130 footprints. Does **not** unlock FLOR-B01 GPS.

## FLOR-B01 exclusion rules (design-only)

Local metre planning rules derived from triage classes:  
`coord/team-v2/staging/w01-florentia-gis/FLOR-B01-EXCLUSION-RULES.json`  
Hard-exclude `later_overlay` as Roman ground truth; keep H3 clear of `attested_roman_context` until survey tie; `unknown` = no claim. **Still no EPSG anchor.**

## Placement status

- EPSG:3003↔6707 authoritative grid `35160622_47161840_R40_F00.gsb`: **missing** (PROJ `open_license=False`) → `best_available=False`.
- Ballpark residual class **~75.95 m** → **REJECTED** for FLOR-B01 anchoring.
- **No invented GPS anchors.** Second Lead ACK required before any fixed survey tie.
