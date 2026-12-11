# REAL-1 P0 — actual glTF Validator report on three corrected rocks
Claim #941, continuation #1021. Report commit 3d4f586b028149320e542ff442773f6b07cd2468; previous full composition checkpoint ddf923179757c5a719dc3c99bf8cf22b4b2e5c63. No live asset edits.

## Recovered validator and scope
Local npm registry DNS failure and absent installed validator were rechecked. Found public vendored glTF-Validator JavaScript package, version 2.0.0-dev.3.10, at flwmxd/QuadSimplify commit a3c752077faa12cfc6538ef63b112c9cd23478d5, tools/gltf-validator/package/gltf_validator.dart.js, Git blob fde3c816678a25c5f5bfdf73ecfde3b096f30c4a. Project package-lock pins the same version. Official Khronos gh-pages bundle also advertises same version (different browser build). Executed mirrored compiled validator JS unchanged in V8 with CommonJS exports and microtask scheduling adapter, no network/external resources; verified version and clean empty glTF control. This is an actual validator execution, NOT verified npm tarball integrity, official CI/T-45 run or independent QA acceptance. The package provenance is a public mirror; require owner-run locked npm package before formal gate closure. No issue filters, severity overrides or truncation (maxIssues=0, writeTimestamp=false, format=glb).

## Six actual validation reports
| Asset | Original errors | Corrected errors | Original/corrected warnings | Original/corrected infos |
|---|---:|---:|---:|---:|
| rock_a | 1017 | 0 | 0/0 | 1/1 |
| rock_b | 927 | 0 | 0/0 | 1/1 |
| rock_c | 963 | 0 | 0/0 | 1/1 |
All 2907 original errors are ACCESSOR_NON_CLAMPED. Each GLB retains one informational UNUSED_OBJECT for TEXCOORD_0; do not remove UV or change material just to eliminate infos. Same geometry/material/draw-call counts and byte lengths. All six raw reports committed under data/art-qa/m38/rock-color-repair/validation/, then re-fetched and checked for exact source SHA, error/warning counts and nontruncation (6/6). These are real resource validation results; no visual/device data.

## Next action
LEAD/QA-A use exact #1021 candidate blobs and actual locked existing T-45 gate. Do not inflate baseline, re-export or make a second validator. If approved, selectively replace only three existing live files with approved bytes using M38-P0-ROCK-INTEGRATION-INTAKE.md, verify current source pins, run full existing CI, and compare actual private route shading. Native P0-2 and actual renderer acceptance pending; optional appearance PARKED. Better/simpler/faster: one real locked gate on actual candidate assets, direct selective replacement, no repeated CPU approximation. No main edit, merge or deployment.
