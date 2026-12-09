# M3.3 — prepared IK geometry (isolated experiment)

Preserve the pinned reference solver's joint constraints, target normals, tilt fallback ordering, height candidate ordering and returned pose. Cache immutable target geometry (normalized normals, ankle targets, terrain axis) and tilt-specific feasible height intervals within a search frame, intersect with current preferred-height envelope for each call. Clear caches at the start of each selector/render invocation. Layer on the previous exact candidate cache, not a replacement for raw framewise recovery. Geometry inputs and outputs must be immutable, and a cache belongs to one rig. Validation still runs on requests; do not interpret saved builds as saved all arithmetic or runtime. The prepared reference is separate from the active branch.

## Executed evidence
Actual near/mid glTF, eight fixtures (two interrupted schedules x four slopes), 120Hz and irregular sampling; execute exact function bodies in JS isolate in three slope batches. First attempt failed at tool level and created no files; rerun after committing implementation/audit succeeded. 7,712 fixed selection comparisons + 3,840 off-grid full JSON-serialized result comparisons against the uncached original selector, all equal (11,552 total, includes repeated fixed ticks). Same accepted pose coverage, contact lock and LOD as prior exact cache. Worst local step at 120Hz .055649446m and irregular .042804438m unchanged. 45/90/30/60Hz not separately rerun in this turn. Separate synthetic differential test over varied joint/tilt/slope/height limits, pivot and invalid inputs: 930 comparisons all equal, 691 accepted, 209 rejected, 30 expected throws. No veterinary anatomical validation or bitwise signed-zero claim.

| Near LOD candidate workload (one fixed sequence and off-grid set per fixture) | Prior builds without preparation | New builds | Reduction |
|---|---:|---:|---:|
| Fixed target geometry | 63259 | 10729 | 83.04% |
| Off-grid target geometry | 29646 | 14630 | 50.65% |
| Total geometry | 92905 | 25359 | 72.70% |
| Fixed tilt/height interval | 77359 | 26782 | 65.38% |
| Off-grid tilt/height interval | 32368 | 31771 | 1.84% |
| Total tilt/height interval | 109727 | 58553 | 46.64% |

Baseline build counts inferred from the reference's per-call/per-tilt recomputation, not wall-clock measurement. Remaining 249172 candidate height attempts and 583897 limb attempts in same counted workload. Prior exact-cache call counts unchanged. Prepared caches still incur key construction, validation, memory and lookup costs; no speed/FPS/latency claim, no actual native device or render evidence. Reproduce `node data/art-manifest/horse-prepared-trunk-audit.mjs [slope]` and `node data/art-manifest/horse-prepared-trunk-limits-audit.mjs`; CLI not separately executed.

## Next gates
P0 ART: bound candidate height/limb attempts, instrument allocations and elapsed native solver time; preserve exact output where feasible and gate approximate budget modes independently against full reference. P0 WORLD/QA: native Apple performance, frame time, memory, visual clearance of mesh/saddle/rider and input timing. P0 movement: turns, stops, gait transitions and unseen nonplanar terrain. Absolute 3m/s peak target remains open. No merge or promotion; isolated branch only.
