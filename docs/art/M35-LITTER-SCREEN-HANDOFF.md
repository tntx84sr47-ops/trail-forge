# M35-LIT-11D/E — screen silhouette and stable budget checkpoint

Scope: isolated experimental PR #956, base M3.5 #849. No runtime or main changes. Canonical ownership still needs LEAD reconciliation; no independent QA takeover.

## Method
10 geometry variants × 3 LODs (30 meshes); actual glTF POSITION and index buffers checked against byte lengths and accessor ranges. Common bounds across LODs; 64x64 binary orthographic masks on XY, XZ and ZY. Error = XOR/union vs finest sampled mask; maximum over three views. For projected screen sphere use measured local center/radius, anchor transform, vertical FOV and render resolution; approximate ground offset, broad frustum intersection, capped radius. Screen proxy = estimated sphere area times sampled silhouette error; NOT actual pixel difference, overlap is counted repeatedly, neither a guaranteed geometric error bound nor physical visual quality. Thin needle mask aliasing can dominate; fixed fragments excluded from variable quality proxy. Need supersampling and camera-dependent projections before production.

## Measured
181 synthetic positions: eye-height orbit, macro pass, stationary camera jitter. Hypothetical render profiles 1266x585, 2532x1170, 1440x900; no real devices. 203 calibration checks + 413358 screen checks + 179311 stability checks = 592872 executed JS checks, not independent tests. Node test supplied but not run in Node CI.

At 6000 cap / 1266x585:
| Metric | Distance C | Screen D | Stable E |
|---|---:|---:|---:|
| Peak triangles | 6000 | 5999 | 6000 |
| Mean triangles | 4397.48 | 5988.69 | 5966.26 |
| Mean finest needle anchors | 0 | 43.36 | 43 |
| Mean error proxy | 1079044.57 | 508818.17 | 530450.56 |
| All transitions | 182 | 407 | 204 |
| Jitter transitions | 0 | 233 | 67 |
Screen D and E spend more mean triangles than C; not equal average resource usage. E limits voluntary changes to 4 per simulation step, 12-step hold and 18% donor loss margin. Forced budget/visibility downgrades bypass that limit; tested emergency cap reduction 6000 -> 1692, all 160 anchors preserved. Hard mesh transitions still unresolved; no frame-time or visual acceptance. Full profiles in SCREEN-METRICS and SCREEN-STABLE JSON. Calibration source blobs in SCREEN-CALIBRATION.

## Reproduce planner checks
```sh
node --test data/art-manifest/m35-litter-budget-screen.test.mjs
```
Calibration JSON measured directly; standalone calibration runner not included in this checkpoint.

## Recommendations to LEAD
- P1: retain C and previous 4514 baseline; E is candidate, not production default. Compare equal mean triangle budgets and measured screen error at supersampled directional views, with actual per-anchor terrain fit and camera clipping. Need temporal crossfade/transition visual proof, native frame-time and memory metrics.
- P1: use time-based hold/cooldown, durable IDs across chunks and deterministic global allocation. Current IDs are local indices and rate limit in synthetic steps. Avoid repeated queue scans and full projection recomputation in production.
- P1 M35-LIT-12: coordinate authoritative WORLD heights/road/water masks; validate clearance for every LOD before any replacement, and retain rejected placements.
- P1 M35-LIT-13: regional palettes, mip filters, texture memory. P1 M35-LIT-14: pin reproducible artifacts and native handoff.
- P0: WD-4 remains held; independent QA #874 and physical iPhone/M2 tests, Godot/Metal captures, Node CI and integration acceptance pending. No merge/deploy requested.
