# M3.8 tranche 14 — offline water junction ownership
Parent #893 at e8f640a4159b4154ad5197b447b342ad0fdc5e03. Isolated child branch, no runtime edits or deployment.

## Results on canonical Golden Scene
- Projected overlap pairs (Float64, area threshold 1e-9 m²): 202 -> 0; pairwise area 31.2979228976 -> 0 m².
- Triangles 18,711 -> 18,696; 105 source triangles modified, 56 fully removed. Lake positions and depth arrays unchanged byte-for-byte as serialized JS numbers.
- Source river plane and interpolated attributes preserved for surviving fragments. Policy: lake footprint first, earlier river triangle first. Not an approved hydrologic ownership policy.
- Float32 output: 0 nonpositive/tiny triangles at cross threshold 1e-9; 30 residual overlap pairs, 0.0000141448461294 m² total (~0.14145 cm²). Do not describe GPU overlap as zero.
- Actual adaptive terrain fit: lake 5,015 and rivers 6,161 unique position samples; zero hidden; max depth change 0.05998325m lake, ~1.91e-14m rivers. Vertex diagnostic only.
- Actual in-memory appendWaterReview glTF: 5,015 lake and 6,168 river indexed vertices; 738,424 raw bytes vs 737,450 prior (+974). No standalone Node export or native import/render.
- Exact pure source logic and committed synthetic cases executed in V8 via assertion adapters: 158 assertions, including 2m/4m grid agreement, plus separate terrain-fit/portable generation checks. No claim of independent validator.

## Reproduce
`node data/art-qa/m38/resolve-water-junctions.test.mjs`
`node data/art-qa/m38/export-golden-water-fixed.mjs /path/to/pinned-world-checkout /fresh/output`
The exporter refuses changed source blobs and an existing output directory. It retains the unresolved flag intentionally: height discontinuities, T-junctions, quantization micro-overlap, continuity of flow and true shader/native behavior are not proven.

## HANDOFF intake
- P0 ART/WORLD: replace source-order ownership with named river/confluence policy; inspect boundary segments and vertical discontinuities up to the original 0.108m, without silently changing source depth.
- P0 ART: shared-edge subdivision and Float32 topology audit for junctions and T-junctions, with no visible cracks or overlap beyond explicit agreed tolerance.
- P1 QA/WORLD: run full Node export, independent glTF validator, matched close-up shots and GPU depth/overdraw tests when WD-4 authorizes native work.
LEAD append once to shared HANDOFF and regenerate registry; no main edits.
