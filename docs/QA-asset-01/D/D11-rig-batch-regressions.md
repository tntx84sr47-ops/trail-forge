# QA-D D11 — rig batch material mutation and remote gear caller
Pinned main 5770891690a2d2edc3bebccd21eb23474b52f3d7. Source rig-batch.ts blob 59be334e47712b07101729682e0bd5137d8e4e51; remote-players.ts blob 9454c2b12af58266ce6b7de8beaed6ed5f9b5d21. Independent V8 execution of extracted exact batchableMaterial, batchKey and RigBatch.check bodies, TS annotations removed and a minimal material/mesh object used to isolate dispatch. No Three runtime, actual material rendering, game scene or device run. No runtime edits.

## D-25 P1: stale batched material classification
At bake, materialFor builds a shared material using map, quantized roughness/metalness, side, flatShading, fog. The Part stores p.mat (object reference), not immutable baked key or vertexColors snapshot. check() immediately returns when m.material === p.mat and remains batchable. If the same material object changes to another still-eligible class, original batch material stays in old class. Also changing vertexColors on same object bypasses check while the baked base color array is based on previous setting.

20 controlled dispatch cases (10 properties x mutate existing object / replace object); base opaque standard material roughness .8, metalness 0, side 0, fog true, flatShading false, vertexColors false. Every case creates a fresh fixture. Candidate comparison = not batchable OR current batchKey != immutable bakedKey OR current vertexColors != immutable bakedVertexColors. No candidate applied to runtime.
| Change | Original fallback: mutate | Original fallback: replace | Candidate class-change detection |
|---|---:|---:|---:|
| roughness .8 -> .2 | 0 | 1 | 1 |
| metalness 0 -> .8 | 0 | 1 | 1 |
| side 0 -> 2 | 0 | 1 | 1 |
| flatShading false -> true | 0 | 1 | 1 |
| fog true -> false | 0 | 1 | 1 |
| map none -> new UUID | 0 | 1 | 1 |
| vertexColors false -> true | 0 | 1 | 1 |
| normalMap none -> new | 1 | 1 | 1 |
| transparent false -> true | 1 | 1 | 1 |
| color change only | 0 | 0 | 0 |

Seven mutation cases missed by current dispatch; candidate guard detects them, preserves color-only path. Color update execution itself not tested here (existing W10 suite tests repaint). Actual proof of an in-game material mismatch requires finding real mutation callers and matched render. Existing W10 tests cover color change, glass material swap and new geometry, not these in-place class changes. Proposed owner fix: immutable key/vertexColors snapshot at bake, check current material eligibility and key against original class before fast path; fallback and schedule safe rebake. Add actual Three unit tests for mutation, changed UV requirement and unchanged color-only fast path. Do not globally rebuild all rigs or change quality policy solely from this isolated witness.

## D-21 follow-up: actual remote gear caller confirmed
RemotePlayers.sync() directly invokes applyGearLodRoot(rig.root, gearLodLevel(Math.hypot(pose.x-cam.x,pose.z-cam.z))) for each available pose. Slot holds rig/blob/char/app/gearSig, no previous tier. This confirms no hysteresis at this call site; earlier 25/60m oscillation is relevant to remote gear, not just the standalone helper. Actual invocation frequency/pose path and visible flicker not measured. Proposal: add per-slot previous tier, initialize on creation, update with existing bandLevel, clear on slot drop/rebuild; still apply visibility to newly worn gear even when tier unchanged. Local hero unchanged. Verify remote vs companion path independently.

## D-26 P2: lifetime ownership review
RemotePlayers.drop() removes rig root/blob and deletes slot; no explicit source geometry/material disposal in that method. RigBatch listens for root removed and release() disposes batched geometry/skeleton, so removal is not evidence of a GPU leak. Need distinguish cached/shared source resources from per-rig allocations, inspect factory ownership and monitor actual repeated join/leave/appearance changes. Avoid blanket disposal of shared maps. W20 holder caches built levels by design, not necessarily leaks. No actual GPU resource count or leak asserted.

Suggestions: LEAD/WORLD route D-25 to W10 batching owner, D-21 to remote gear owner, D-26 to lifecycle owner. QA-C review material appearance with actual images; QA-D verify source delta after fixes. Main and ART untouched.
