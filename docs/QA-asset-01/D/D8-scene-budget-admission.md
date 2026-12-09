# QA-D D8 — scene budget reconciliation and aggregate asset admission

Pinned main 8c38a420733a036c1b21778296dae6ed6c2720e5. Source blobs data/perf-budget.json a55c4af4b8ee77462ea594846532633eabc1dcdb, docs/world/perf-budget-scenes.json 8c5231aae3d9837b6fe01464a374c8a4ac45871c. Actual calculation from stored JSON in V8; no fresh render, no Apple benchmark. All ART/QA pins unchanged since D6/D7. No source changes. Historical software WebGL counts do not establish current main or Godot performance.

## D-20 P1: triangle budget evidence gap
Current lite policy 150 draws, 200,000 triangles, 30fps, warning above 85%; full 300/600,000/50. Stored W10 data: 24/24 within draw-call ceiling, 5/24 within triangle ceiling, 19/24 over triangles, 21/24 over 85% of triangle ceiling (includes over-limit), one over 85% of draw ceiling. Reconcile with docs/world/PERF-BUDGET.md table from different run; do not combine rows. W10 spec explicitly asserts draws only; G3 e2e separately asserts both for a camp frame. No claim current CI fails or that a new gate should silently change existing W10 semantics.

| v2 Low scene | Historical draws | Historical tris | Triangle headroom |
|---|---:|---:|---:|
| camp | 68 | 289703 | -89703 |
| village | 48 | 177594 | 22406 |
| road | 41 | 167546 | 32454 |
| lake | 42 | 166294 | 33706 |
| evening | 70 | 299973 | -99973 |
| night | 98 | 319904 | -119904 |

v2 High camp maximum recorded triangles 1,175,867 (587.9% of lite budget); v2 High evening largest draw count 135 (90% of lite). This is stored historical data, not fresh capture. LEAD/WORLD should rerun existing W10 and G3 tests at common commit and camera, with raw per-category geometry counts, without conflating historical numbers with current state. Separate PASS for draws, triangles and hardware time; historical triangles FAIL against policy in 19 cells. Native Golden Scene uses camp/river/market, fixed export seed42, not same set of W10 locations: do not substitute this table for WD-4/Godot device evidence.

## D-22 P1: aggregate character admission proposal
D6 assembled lamellar prototype estimated visible triangle counts near 29588, mid 22244; 26 stored body primitives plus separate head/eyes/hair 5 = 31 nominal primitive entries per actor. These are not draw calls. No shadows, culling, skin overhead, tools or helmet counted. D1 horse mid 2912 and deer mid 528. D4 brig mid complete rig 2088, rowboat mid 612, oar mid 96. Scenario arithmetic only: additions to each historical scene assume no existing asset is removed, no culling, all visible. Actual replacements must subtract old geometry counts measured on matched view. Not a performance prediction or approved actor cap.

| Hypothetical additional visible assets | Triangles | Share of lite budget | Nominal primitive entries (when known) | Historical rows still below triangle cap if added |
|---|---:|---:|---:|---:|
| One near lamellar actor | 29588 | 14.794% | 31 | 3/24 |
| Two mid lamellar actors | 44488 | 22.244% | 62 | 1/24 |
| One near + four mid lamellar actors | 118564 | 59.282% | 155 | 0/24 |
| Two near + six mid lamellar actors | 192640 | 96.320% | 248 | 0/24 |
| Six mid horses + six mid deer | 20640 | 10.320% | 30 | 5/24 |
| Four mid brigs + four mid rowboats + eight mid oars | 11568 | 5.784% | N/A | 5/24 |

One near actor addition fits only historical v1 Low lake, v2 Low road/lake; two mid fit only v1 Low lake. Existing WORLD W23 category allocations 30 character calls, 24 fauna, total 150 incl shadow; naive individual primitive submission of a 31-entry hero could exceed character allocation even before other heroes, but actual batching/shadow counts unknown. This is a risk to test, not a proven draw violation. Proposed acceptance intake: for replacement, measure base and candidate geometry by owner with identical camera, visible actors, scene export, preset, resolution and device; report full/main/shadow calls where available, GPU+CPU time and actual memory; do not add hypothetical counts to a live measured frame. No budget changes without LEAD approval.

Suggestions: P1 LEAD/WORLD reconcile W10/G3 and current data, rerun same-pin scene census; P1 ART/LEAD prototype far actor simplification and material batching before admission, verify no regression in close-up quality. Keep WD-4 controlled by WORLD. QA-F may consume this numeric planning evidence only, not actual capture.
