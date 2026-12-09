# M3.8 tranche 15 — experimental water seam reconciliation
Parent #901 at a42f430bb3c79a9727077946c62ada85369088e8. Source water and physics unchanged; offline visual candidate only.

## Canonical measured results
| Metric | Before | Candidate |
|---|---:|---:|
| Height-mismatch shared intervals (>1 µm) | 45 | 0 |
| Mismatched shared-edge length (m) | 17.124214 | 0 |
| Maximum shared-edge height gap (m) | 0.1080500874 | 2.71e-14 |
| Partial shared-edge intervals | 65 | 0 |
| Flow mismatch intervals (vector delta >0.05) | 56 | 0 |
| Projected overlap pairs Float64 | 0 | 0 |
| Projected overlap pairs Float32 (area threshold 1e-9 m²) | 30 | 0 |
| Triangles | 18,696 | 18,802 |
| Raw water buffer bytes | 738,424 | 742,364 |

32 triangles subdivided; +106 triangles; 402 distinct full vertex records changed by the envelope/flow blend. Maximum upward displacement 0.1080500874 m; maximum flow vector change 0.5. Radius 1.5 m (experimental, not artist-approved). Existing diagnostic depth attribute follows upward displacement; existing normals and colors remain diagnostic, no physically simulated flow. No lowering. 11,207 unique position samples tested against adaptive terrain, 0 hidden; no Float32 triangle at or below signed cross threshold 1e-9. No overlap above audit threshold in either precision. Audit is not a formal proof of watertightness or GPU appearance.

36 assertions passed in V8 on exact pure source and test fixture logic (18 synthetic + 18 canonical), including 2m/4m seam grid checks; separate portable glTF assembly in memory. Full Node CLI, independent glTF validation, native rendering, actual device measurement not run. The prior source-order ownership remains experimental. No main or runtime changes.

## Reproduce
`node data/art-qa/m38/water-seam-reconcile.test.mjs`
`node data/art-qa/m38/export-golden-water-seam.mjs /path/to/pinned-world-checkout /fresh/output`

## HANDOFF intake
- P0 WORLD/ART: review actual 10.8 cm local upward displacement against source hydrology, ford and boat contact; approve or reject the visual envelope before integration.
- P0 ART: update visual normals and depth palette from the candidate surface, introduce named river ownership and source-aware flow blend; validate no artificial uphill flow or flow speed claims.
- P1 QA/PERF: run full Node export, independent glTF validator and matched low-camera junction capture in authorized renderer; record shoreline, reflection and depth-buffer behavior.
- LEAD: append intake once to shared HANDOFF and regenerate registry. Do not merge or deploy this candidate without review.
