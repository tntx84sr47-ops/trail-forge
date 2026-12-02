# G1 — World render overhaul

How the world is drawn and how it is measured. Numbers here come from `?bench=1`.

## Honest limits
- There is no real GPU or iPhone in this environment. Frames are rendered by SwiftShader (software GL, ~2-7 FPS), so **mean/p95 frame ms are only good for before/after comparison**, not as phone timings. Draw calls, triangles, geometries, textures and programs are real counts.
- The bench measures the phone path (no desktop SSAO/Bloom composer) on every tier; on `high` the composer would add its own passes.
- Screenshots use `?gpu=1` (ANGLE/SwiftShader) at 844x390.

## How to measure
`?bench=1` flies the camera over five fixed spots (camp, forest, lake shore, village, hill with a view), 3 s each, for low, medium and high in turn, with time pinned to morning and clear weather. When finished it writes `window.__tfBench`, an on-screen JSON and `console.log('TF_BENCH ...')`.

```
node scripts/bench.mjs http://127.0.0.1:4851/ docs/bench/after.json 844x390
node scripts/bench-table.mjs docs/bench/before-844x390.json docs/bench/after.json
```

Screenshots: `G1_TAG=before|after npx playwright test tests/e2e/g1-shots.spec.ts` writes `docs/shots/G1-<tag>-<spot>-<day|sunset|night>.png` plus rain at camp and lake.

## Bench: BEFORE (commit 06d6dd5) and AFTER stages 0-2
Raw: `docs/bench/before-844x390.json`, `docs/bench/after-g1-844x390.json`.

| tier | point | calls | tris (k) | geom | tex | prog | mean ms | p95 ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **BEFORE** 06d6dd5 844x390 | | | | | | | | |
| low | camp | 102 | 394 | 197 | 17 | 24 | 364.8 | 433.3 |
| low | forest | 92 | 324 | 204 | 17 | 24 | 330.0 | 349.9 |
| low | lake | 100 | 328 | 239 | 17 | 24 | 281.8 | 300.0 |
| low | village | 112 | 323 | 292 | 17 | 24 | 290.9 | 300.1 |
| low | hill | 120 | 361 | 319 | 17 | 24 | 377.1 | 399.9 |
| **low** | **all** | **120** | **394** | | | | **328.9** | **433.3** |
| medium | camp | 109 | 764 | 392 | 33 | 44 | 656.6 | 833.2 |
| medium | forest | 93 | 649 | 427 | 35 | 44 | 527.8 | 549.9 |
| medium | lake | 116 | 717 | 462 | 35 | 44 | 500.0 | 516.6 |
| medium | village | 131 | 719 | 516 | 37 | 44 | 530.5 | 550.0 |
| medium | hill | 138 | 751 | 542 | 37 | 44 | 670.0 | 750.0 |
| **medium** | **all** | **138** | **764** | | | | **577.0** | **833.2** |
| high | camp | 109 | 1331 | 610 | 44 | 44 | 1188.8 | 1200.0 |
| high | forest | 94 | 1215 | 635 | 44 | 44 | 1072.2 | 1083.3 |
| high | lake | 116 | 1285 | 670 | 44 | 44 | 1005.5 | 1049.9 |
| high | village | 128 | 1281 | 722 | 44 | 44 | 1072.2 | 1083.3 |
| high | hill | 142 | 1319 | 748 | 44 | 44 | 1272.2 | 1299.9 |
| **high** | **all** | **142** | **1331** | | | | **1122.2** | **1299.9** |
| **AFTER** d5a2e86 844x390 | | | | | | | | |
| low | camp | 99 | 400 | 204 | 17 | 21 | 333.3 | 350.0 |
| low | forest | 80 | 327 | 209 | 18 | 22 | 313.3 | 350.1 |
| low | lake | 83 | 329 | 231 | 18 | 22 | 277.3 | 283.4 |
| low | village | 107 | 328 | 279 | 18 | 22 | 287.9 | 300.0 |
| low | hill | 117 | 365 | 307 | 18 | 22 | 351.8 | 366.7 |
| **low** | **all** | **117** | **400** | | | | **312.7** | **366.7** |
| medium | camp | 109 | 767 | 376 | 35 | 41 | 646.6 | 783.3 |
| medium | forest | 94 | 653 | 401 | 37 | 41 | 525.0 | 533.4 |
| medium | lake | 113 | 721 | 436 | 37 | 41 | 522.2 | 533.3 |
| medium | village | 123 | 718 | 487 | 39 | 41 | 552.8 | 583.3 |
| medium | hill | 144 | 757 | 526 | 39 | 41 | 676.6 | 716.6 |
| **medium** | **all** | **144** | **767** | | | | **584.6** | **783.3** |
| high | camp | 110 | 1336 | 582 | 47 | 41 | 1155.5 | 1166.7 |
| high | forest | 95 | 1220 | 607 | 47 | 42 | 1083.3 | 1116.6 |
| high | lake | 110 | 1289 | 640 | 47 | 42 | 1022.2 | 1050.0 |
| high | village | 123 | 1286 | 691 | 47 | 42 | 1094.4 | 1116.7 |
| high | hill | 148 | 1325 | 730 | 47 | 46 | 1388.8 | 1416.5 |
| **high** | **all** | **148** | **1336** | | | | **1148.8** | **1416.5** |

| tier | calls max (before → after) | tris k max | mean ms | Δ mean | p95 ms |
|---|---|---|---|---|---|
| low | 120 → 117 | 394 → 400 | 328.9 → 312.7 | -5% | 433.3 → 366.7 |
| medium | 138 → 144 | 764 → 767 | 577.0 → 584.6 | +1% | 833.2 → 783.3 |
| high | 142 → 148 | 1331 → 1336 | 1122.2 → 1148.8 | +2% | 1299.9 → 1416.5 |

