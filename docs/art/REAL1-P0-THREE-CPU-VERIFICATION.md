# REAL-1 P0 — real Three r187 CPU geometry verification
Parent 7b68fc3e4dd18c68ba656192d57c27173ac3c36a; main cf5d787df4ac4c660d45e0caf8fec358aece7eee; same PR #1016. No changes to runtime in this commit. Three 0.187.0 verified in client lock, upstream r187 core blob 0ee9b6d588348c3177b91d6093cfe8b167778db8; BufferGeometryUtils blob cc9b14d3f2b1619ef617810a3d36e4e43b69211f. Candidate bake blob 4740f56d03dd2517d211ecf3251d851dacb52f02; baseline main blob 23de50ee384df9924283dae291a1ec38f86da5ef. Executed upstream real Three core and actual mergeGeometries in V8 after mechanically replacing module imports/exports and removing TS-only syntax from the exact bake body and test helper. Actual engine geometry/matrix/material operations, no geometry doubles. Not npm/Vitest execution, WebGL render, real authored NPC mesh, IK, terrain, hardware, or visual acceptance. Context not used by these fixtures; separate earlier real-core sweep verified isolation/fallback with a scoped context double. 

## Same fixture matrix baseline vs candidate
36 cases (4 scales, 3 placement heights, 3 yaws), 2160 breathing updates each. Detached meshes are boot/body/rotated nonindexed box, two materials. Synthetic horizontal contact plane; same story-world placement order. Baseline measures the known defect without asserting it; candidate asserts the result.

| Metric | Main | Candidate |
|---|---:|---:|
| initial contact failures | 36/36 | 0/36 |
| scale failures | 27/36 | 0/36 |
| maximum breathing contact gap (m) | 0.201600 | 0.000000 |
| max initial height error (m) | 0.442000 | 0.000000 |
| max horizontal scale error | 0.340000 | 0.000000 |

Candidate exact helper 2304 checks. Random phase of breathing affects the old peak by a small amount; the output is a measured run, not universal. The earlier separate real Three sweep (42 fixtures: 36 geometry, 6 fallback/spirit, 2538 checks) found max contact error 0m with correct parent matrix update; initial baseline harness error caused by stale parent matrices was corrected before recording results. No claim the actual pink NPC is fixed. AABB normalization is only a single contact plane; slopes require actual feet and WORLD context. Client dependencies not installed locally; git clone fails DNS, GitHub connector provided exact source. No full build, CI or device tests. Existing focused Vitest suite expanded; run with root and client dependencies installed: npx vitest run tests/real1-baked-story-npc.test.ts tests/real1-story-npc-visibility.test.ts.

Better: exact private build with actual resident_fisher/elder/child tests and O1 route screenshots. Simpler: no more synthetic adapters; use current suite and shared WORLD ownership. Faster: LEAD run existing tests on this pin, WORLD provide exact NPC ID, seed, coordinates and drawn-surface measurements. Peer response pending. No main, merge, deploy or DONE.