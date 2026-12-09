# MARINE-29 — actual skinned hero contact and lower trouser weights
Continues #899 from 71ccd687307aa4154737c4cb937ee8b76c7e81c2. Exact hero glTF pin 6772882dc57c00687331dc74a3af7aa04ada911d, blob c343cb865887a248614cc2e1e235a1938fbd779b. No shared hero asset edited, no main, runtime, export, gameplay or deployment change.

## Actual mesh audit
CPU linear blend skinning uses original glTF inverse bind matrices, original joint hierarchy and four-weight vertex attributes, checks data layout and normalized weights. 4678 vertices, 8404 triangles (cloth 2732/4840, skin 1212/2156, leather 466/896, sole 268/512). Maximum bind-pose reconstruction residual 7.941e-8m. Grid broad phase and triangle SAT narrow phase identify surface contacts, not exact solid penetration depth, continuous collision, physical forces or contact appropriateness. Source body has head attachment rather than integrated head; no hair/face/extra outfit. 
In MARINE-28 pose, lower cloth has excessive torso/core influence: worst trouser vertices at rest Y=.058 have ~.521 core and ~.479 knee weights. During seated knee flexion they descend through deck/floor. At phase .28 many below-floor cloth vertices dominated by core or knee. Candidate optional reweight modifies 654 lower-cloth vertices only: fade from existing weights below Y=.55 to knee/ankle blend by .37, ankle transition .21–.09, side by local X. Retains original bind positions; other materials exact. Does not alter glTF or export weights. Not necessarily correct for walking/running/other poses, seam quality, knee bends or all clothing; needs character ART review and skin deformation visual test.

## Results
Exact fetched sources and pinned hero in V8 with Node assert/import adapters; marine29-check.mjs 307340 assertions PASS. 3 effort levels x25 phases x2 LOD x2 vessels=300 paired body-pose comparisons (baseline and weight candidate); counts are triangle pair surface intersections, not distinct vertices/unique collisions. No real-time performance claim.
| Item | Rowboat | Ferry |
|---|---:|---:|
| Baseline cloth-floor/deck pairs | 28586 | 29066 |
| Candidate cloth-floor/deck pairs | 0 | 0 |
| Worst cloth Y relative to reference floor before | -.271357m | -.363538m |
| Lowest cloth Y relative to reference floor after | +.053154m | +.015789m |
| Sole-floor/deck pairs unchanged | 24600 | 33600 |
| Candidate cloth-seat pairs | 464 | 0 |
| Total hero-oar surface pairs unchanged | 53183 | 46777 |
Body contact AABB-filtered candidate pair tests 363688 combined old/new. Oar contacts include intended grip; not proof of correct grasp or all harmful intersections. Sole bottom is ~4mm below floor reference, intentional vs excess contact not yet reviewed. Rowboat cloth-seat contact persists, ferry still lacks rowing seat. Actual source triangles skinned, not just joints. docs/art/marine29-skin-preview.svg CPU depth raster side at effort1/phase .28 with reference floor line, simple material palette, not actual PBR/game screenshot; no visual approval. 
Node CLI repro: node data/art-manifest/marine29-check.mjs /path/to/pinned/hero-portable-complete-body.gltf. CLI, real WebGL/CI/native/Apple tests not run. 

## Next
P0 coordinate character ART on lower-cloth weighting (standing/Idle/Walk/Run/Grip, seam and ankle deformation); do not silently alter pinned hero. P0 resolve sole footprint, actual pelvis support/rowboat seat and ferry rowing bench, inspect hand/finger/oar contact classification and wrist roll, shorten ferry step; repeat actual mesh audit. P0 true browser build/render gate and continuous sweeps. No production hook or approval. LEAD append once.
