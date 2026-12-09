# M3.8 tranche 26 — canonical export repeatability and whole-bundle guard
Parent #919 at a1652d157bb8c5b99c57b7c026a3240751f4b9f2. Isolated ART review branch, no runtime changes, no production deploy.

## Actual evidence
Two independent full assemblies from immutable WORLD #873 revision b249ea89834a10ea691bfc93f87b1e54d8f0651b, with all three Git blob pins verified through the repository connector. Rebuilt terrain, junction repair, seam reconciliation, appearance and packed glTF from scratch twice. Serialized the glTF, both RG8 sidecars, manifest and guarded native JSON payload. All five outputs were byte-for-byte identical between the two runs: 6,019,157 bytes compared. SHA256 values and sizes in golden-water-export-repeatability-audit.json. This was V8 in-memory execution with import and encoding adapters; custom SHA256 checked against known empty/abc vectors. NOT a Node filesystem export, independent Khronos validation, Godot import or GPU run.

| Artifact | Bytes |
|---|---:|
| golden-water-staging.gltf | 3,587,958 |
| lake-water-mask.rg8 | 10,074 |
| rivers-water-mask.rg8 | 12,410 |
| manifest.json | 1,577 |
| native-payload.json | 2,407,138 |
| Total | 6,019,157 |

11,242 indexed water vertices and 18,802 triangles remain unchanged. File sizes include serialized JSON/base64 overhead, not GPU memory.

## New verification
water-bundle-verify.mjs checks exact output inventory, each file digest, pinned WORLD provenance, decoded glTF versus native payload channel equality, and every RG8 pair against the corresponding native vertex mask. Four actual negative cases rejected: corrupt mask; duplicate output; native payload mask mismatch; a tampered mask with an updated matching file hash (cross-file mismatch still detected). A manifest is not a digital signature or a trusted source of authorization.

## Real filesystem runner
```sh
node data/art-qa/m38/check-water-export-repeatability.mjs <pinned-world-checkout>
```
Runs the existing staging and guarded native exporters twice in independent fresh temporary directories, verifies every output with Node crypto and Buffer, compares size and SHA256 across the two runs, cleans only its own scratch directory. Four subprocesses. Runner authored but not executed here. Compare the printed hashes with the recorded in-memory audit; a difference must be investigated, not silently accepted as native parity.

## Blockers
Local environment has Node v22.16.0 but direct GitHub clone/fetch failed with DNS "Could not resolve host: github.com"; full pinned source checkout not locally available. Repository connector supplied canonical bytes for in-memory tests. Godot executable absent. Native GPU and Metal not tested; WD-4 and QA approval remain required. No claim of file generation on disk for the canonical scene.

## Suggestions / intake
- QA A #876: run filesystem runner from immutable checkouts, compare the five hashes, independently validate glTF and preserve logs.
- WORLD / QA E #880: run existing #917 native readback probe on verified payload, resolve observed format/precision/compiler errors.
- QA F #881 / PERF: use existing matched capture workflow and actual Metal backend after approval. No duplicated harness.
- LEAD: append intake once to shared registry; reconcile stacked review branches with approved main. No merge or deployment requested.
