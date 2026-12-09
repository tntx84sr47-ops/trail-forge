# FAUNA-02B — terrain contact, gallop and contact-event transitions
Base: FAUNA-02A 59aaa72426492e6aa2f0045f1d57e85f493b9374 (#886). Same ART branch, no runtime hooks, no WORLD/COMBAT or QA changes. Separate delta clip pack; old FAUNA-02A and FAUNA-01 #870 evidence remains valid at its pinned source.

## Results
- Added visual sagittal gallop (0.52 s, 1.22 m stride, 2.346 m/s authored speed), left/right lead option, 11 of 96 flat phase probes with all four legs in swing. Not a validated real deer sprint or biomechanical dynamics model.
- Terrain-aware walk/trot/gallop: bounded sagittal spine pitch, actual rigid hoof vertex clearance, analytic two-link inverse kinematics, feasible root height. Constant-speed stance holds world Z if worldZ advances by stride per cycle; user must provide a continuous height function. No lateral roll, turning, terrain collision at edges or real runtime integration.
- Four transition directions via smooth phase/duty/offset blending and analytically integrated distance/time. Each stance anchor fixed through its own contact event, swing interpolates between anchors. Export transition clip includes one steady cycle before and after three-cycle transition so exported endpoints align to corresponding steady gait. These authored transition clips are long (~3.05–4.55 s); responsive runtime needs explicit integration/shorter validated transitions, not automatic playback.
- Separate glTF motion pack: gallop and four non-looping transition clips at 60 fps default; existing five A clips unchanged. Terrain-dependent evaluation is analytic and not baked into flat glTF.

## Exact executed evidence
V8 adapters executed fetched source and audit: 215,613 assertions pass; 14,454 analytic poses (both LODs), 1,494 strict nonadjacent crossing probes (0 detected). Terrain profiles: flat, ±18% sagittal grades, rolling sinusoidal and combined longitudinal/cross grade. Transitions tested flat, uphill and rolling. All sampled targets reachable; maximum analytic FK/contact/stance drift <1e-7 m, all sampled vertex penetration <1e-7 m. Before: A flat gait shifted to center height on same profiles penetrated terrain up to 136.785 mm; after: sampled analytic residual within floating point. This is a controlled synthetic test, not an in-game claim. Strict crossing detector excludes tangencies, coplanar overlaps and adjacent faces; not continuous collision proof.

Initial direct blend endpoint mismatch 13.622 mm; with exported pre/post-roll splice mismatch <1e-8 m for all four directions. Decoded binary float32 and quaternion midpoint audit max hoof position deviation 2.7074 mm (gallop_to_trot), longitudinal stance drift 0.8224 mm and sampled vertex penetration 0.6769 mm. Gallop only max deviation 2.1492 mm. Legacy A audit rerun 80,694 assertions, original buffer sizes unchanged. Actual native playback, external Khronos validation, Node filesystem invocation, full suite, GPU FPS and devices not run. Lead -1 is exposed but not independently matrix-validated. True anatomical muscle deformation, faster sprint, multidirectional gait/turn and dynamic terrain remain further work.

## Reproduce
`node data/art-manifest/fauna02-deer-terrain-audit.mjs`
`node data/art-manifest/fauna02-deer-motion-cli.mjs /tmp/tf-fauna02b`
`node data/art-manifest/fauna02-deer-audit.mjs`
[Matched source-derived software projection](FAUNA-02B-TERRAIN-COMPARISON.svg): same scale/camera, old vs new on 18% uphill, selected maximum sampled uphill trot vertex penetration 110.657 mm; three gallop poses. Not an in-game/native image.

## HANDOFF intake (append once)
2026-12-09 | ART FAUNA-02B | Suggestions: (1) ART P1 FAUNA-02C reference-based facial/coat surface and geometry, eyes, ears, fur direction and regional variations; preserve skin budgets and source review; (2) ART P1 independent anatomical motion reference review, lead symmetry, short responsive transitions, lateral balance and turn validation; (3) WORLD/LEAD P1 review terrain visual hook and authoritative speed mapping only after existing WD-4 gate, no physics override; (4) ASSET-QA A/B/E delta pin new motion pack after original checks, external validator and native playback, avoid duplicate claims; (5) LEAD intake once to suggestions registry and keep FAUNA-02B QA distinct from A and #870. No merge/deploy requested.
