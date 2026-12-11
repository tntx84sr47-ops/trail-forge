# NG04 checkpoint 6 — real recessed facade GLBs (review only)
Main pin a34c5461ad03992463c057b7cd5e502d228c12ec, original generator 517ae834f1c08c563d715cbf4c5191520f53ffcc. Existing textured village kit, independent of M3.4 offline joinery #939; WORLD owns live placement, collision/interior/traversal; LEAD owns admission.
## Deliverable
Six actual GLB review binaries under docs/art/ng04-facade-preview/, commit 04b86f0042994abf62cd1ba19c348c79efa25c73. No production asset replacement. 25 apertures (6 closed doors, 19 windows), face-local wall cutouts, 20cm lined reveal, four-piece surrounds rather than solid overlay, inset panes and mullions, closed door leaves/backing, jambs, sill, shutter hardware; clipped facade beams where they crossed openings. Existing foundation/roof and tower unchanged by facade-only generator transform. No walkable interior, no door interaction, no physics modification; barn loft retains old design. Existing 3 material primitives per GLB, same texture loader/material set; no additional draw groups by design. Geometry cost increases and must be measured: 
| model | triangles before | after |
|---|---:|---:|
| house_a |1878|2242|
| house_b |2374|2994|
| house_c |1890|2254|
| hall |2758|3414|
| barn |1638|1708|
| workshop |1994|2358|
Total six GLBs 1,631,416 bytes.
## Evidence
Ran original generator writer in V8 with a minimal byte-compatible Buffer adapter; reproduced all seven original committed village GLBs byte-for-byte (1,412,808 bytes). Applied five unique reversible generator transformations; exported six GLBs, uploaded Git blobs and committed tree, then independently downloaded committed files and parsed actual binary channels. 15,606 assertions pass (finite channels, nondegenerate triangles, 200 sampled exterior-facing aperture rays, first-hit material). All 200 original sample points blocked at/outside nominal facade; candidate 0 at facade, actual first hit recess depth .1075–.1550m, pane/closed door first-hit as expected. Not a full coverage or actual visibility/collision test. Tower unchanged in regenerated original/candidate bytes; not uploaded. Node replay saved in docs/art/ng04-facade-recess-check.mjs; actual V8 tests executed, Node CLI not run here. 
## Material/UV compatibility
Updated guarded labels to include exact facade-only and facade+rake generator signatures, in addition to original/rake. 43,596 exact labels on six committed facade GLB main primitives; source captures across both new variants 89,796 labels and 155,100 metric UV/non-roof assertions. All passed. Facade+rake combined binary not exported. Current combined hook from checkpoint5 unchanged, archsurface=1&archuv=1, but use latest label table. Any unknown asset falls back. No new shader/texture groups.
## Admission
Inspect six review files in existing private host: temporarily swap existing asset seat only, use existing textured loader and compare original vs facade near camera front/side/back, daylight and dusk, inspect roof, reveal corners, beam ends, glass, shutters, threshold/closed leaf and shadow. No production change. Verify loader attributes/TS, cold upload and near frame p95, compare old vs new triangle/draw budgets. No actual Three renderer/GPU/device or screenshots checked in this lane; artistic HOLD. Sample rays do not prove physical traversal or wall shell closure; WORLD must design entry/exit and interior before actual access. Source transforms in ng04-facade-recess-source.mjs; apply to isolated original generator, not a competing new system. No main, CI dispatch, merge, or deploy. Suggestions #363: one furnished interior pilot with proper floor and room scale after WORLD resolves collider/door contract; no false playable-interior claim.
