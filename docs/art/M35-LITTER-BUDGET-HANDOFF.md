# M35-LIT-11 A-C — offline budget handoff

Scope: isolated study on review/m35-lit10-contact-20261209, draft #956 targeting M3.5 #849. No canonical runtime, no new ownership over independent QA or WORLD, no merge. Existing ownership file still lists 09 active / 10–14 reserved; LEAD must reconcile before integration.

## Verified
Actual published glTF index counts and 160 anchor transforms, source blob IDs in M35-LITTER-BUDGET-METRICS.json. Reproduced 4514 baseline, 1692 mandatory coarse, 17800 all-near except fixed fragments. 241 synthetic camera positions including 60 stationary-jitter frames. Executed JS checks: A 306554, B 306552, C 153276 (766382 total, not independent tests). All simulated budget checks passed. Node fixture supplied, not executed in Node CI.

| Cap | A mid-first transitions / proxy | B reserve transitions / proxy | C utility transitions / proxy |
|---|---:|---:|---:|
|3000|38 / 73.99|69 / 74.50|60 / 91.89|
|4514|71 / 141.34|104 / 125.29|179 / 168.24|
|6000|180 / 197.91|124 / 180.38|211 / 206.62|

C improves the chosen synthetic proxy, but more switches than A. B is rejected as universal default: sacrifices medium coverage at higher caps. A remains stability fallback. C is experimental candidate, not production default. Finest needle LOD remains rare: mean 0.266 anchors at 4514 and 6000; at 3000 zero. Need family-specific priorities or measured screen-space error before artistic acceptance. All policies preserve fixed 48 fragments; no geometry fit or actual rendering verified. The proxy is arbitrary inverse-distance weighted LOD value, not FPS, visual quality, or a physical metric.

## Reproduce
```sh
node --test data/art-manifest/m35-litter-budget-policy.test.mjs
```
## Next recommendations
- P1 M35-LIT-11D: calibrated projected screen error using actual mesh bounds and camera FOV, stable IDs across chunks, switching-rate limits, deliberate macro-camera trials and actual matched visual captures; no unbounded hard switching. Profile CPU complexity of sorting; utility candidate repeatedly sorts small queues and is not optimized for production.
- P1 M35-LIT-12: native/authoritative terrain data and masks; check each LOD clearance and bounds after replacement. Preserve 4514 baseline fallback until this is demonstrated.
- P1 M35-LIT-13: regional material and mip comparison. P1 14: reproducibility pins and native handoff.
- P0 LEAD/WORLD/QA: retain WD-4 gate and independent QA #874; no Apple FPS, draw call, native visual claims, or release readiness until measured. Merge only with existing M3.5 owner approval.
