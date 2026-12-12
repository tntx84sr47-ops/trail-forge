# H16 G1 rollback gate

Companion to #1393's framing gate. At main a41e3b9a, actual adapter blob 92ab564273ae59efe90c3e4947a1cc9ed0eb2017 adds the loaded GLTF scene to the body before checking mandatory bones; v.model is assigned only after validation. A missing bone can therefore leave a scene node outside release ownership. Source-confirmed risk, not yet a reproduced live defect. H10/LEAD owns the adapter.

New e2e: real valid dummy mount/release and a negative case which intercepts the actual GLB and renames exactly one node H_head to X_head without touching BIN data. Actual pinned GLB f5d89343ada5e41ead6ad22a7ed133f6286cfc21 inspected: 44508 bytes, JSON chunk 4960 bytes, one H_head name token, one skin, same-length JSON mutation parses. This is a test fixture, not new art.

Run `npx playwright test tests/e2e/hero-v2-h16-rollback.spec.ts --trace off` on LEAD executor with dev server. Baseline, mounted/rejected and restored PNGs plus JSON receipts under test-results/hero-v2-h16-rollback/. Expected negative gate: no attached hero-v2 nodes even when active/mounted=0; legacy meshes restore exactly by UUID/visibility; look unchanged. A failure should be handed to H10, not waived. Default procedural pilot deliberately disabled for this narrow test. No pixel equality or native/device/lifetime claim.

Status: actual GLB fixture mutation checked in connector V8; new Playwright tests not executed. No runtime change. Suggestions: validate before attaching, or transactional cleanup on failure; verify no duplicate model on error and normal release. Keep original functional and framing tests.
