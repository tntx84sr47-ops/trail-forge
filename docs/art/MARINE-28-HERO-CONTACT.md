# MARINE-28 — hero rig contact retarget study
Continues #899 from 6876ddbc0387fdd753c2a0be679171dd736a58f1. Actual hero glTF pinned at commit 6772882dc57c00687331dc74a3af7aa04ada911d, blob c343cb865887a248614cc2e1e235a1938fbd779b (46 nodes, Idle/Walk/Run/Grip); no asset copied or edited. MARINE-11 two-bone solver adapted to MARINE-27 short rowboat/long ferry grip. No main, authority, runtime hook or animation export.

## Study parameters
Rowboat root [0,.40,.23], ferry [0,.49,-1.0]; fixed foot centres x +/- .13, y .08/.35, z .87/-.38 respectively. Pitch amplitude .06 rad times effort. Rowboat offset [-.12,.12], ferry [-.27,.24] vs MARINE-11 nominal root. Independent foot offset .52/.62 from oar station. Recipe chosen from coarse fixed-position search; not a globally optimal posture. The new feet were moved forward to avoid severe knee flexion (first ferry recipe with old foot offset .22 produced interior knee angle ~17 degrees). Palm reference [0,-.05,0], sole reference [0,-.095,.105] retained from original rig study; closed fingers heuristic only, no skin intersection or grip surface validation. Hero faces +Z in this study, rowing orientation not yet approved. Root height is not actual pelvis/seat contact. Ferry needs actual rowing seat design; no seat added. Foot reference locations do not establish entire sole support. 

## Numeric results
Exact fetched source modules and actual pinned rig document in V8 using Node import/assert adapters. 122920 assertions PASS; 5 efforts x 241 phases per kind. Same new grip targets for default and optimized recipes. 
| Craft | Default reachable | Retargeted reachable | Elbow interior angle | Knee interior angle | Largest local quaternion step |
|---|---:|---:|---|---|---|
| rowboat | 1018/1205 | 1205/1205 | 43.75–134.72 deg | 91.36–91.82 deg | 2.42 deg |
| ferry | 190/1205 | 1205/1205 | 52.55–174.30 deg | 80.15–80.60 deg | 10.09 deg |
Max point reference residual 1.225e-15 m; loop endpoints exact, unit quaternions. Coarse review bands elbow 30–176 and knee 75–100 are project screening heuristics, NOT anatomical joint limits or proof of plausible skin deformation. Ferry elbow near extension and relatively high single-step angle remain concerns. No shoulder/wrist twist, collision, full support, balance, finger contact, foot/seat mesh or loaded animation visual approval. No continuous interpolation guarantee. 
Reproduce with node data/art-manifest/marine28-check.mjs /path/to/pinned/hero-portable-complete-body.gltf. Node CLI not run here. Actual solved joints and source vessel deck/seat/floor projection at phases 0/.28/.78: docs/art/marine28-contact-preview.svg; schematic, not skinned model or game render. No CI, browser, Apple results.

## Next
P0 MARINE-29 actual skinned hero geometry, seat/pelvis support and full sole footprint, collision against hull/seat/oars, retarget finger/wrist and reduce ferry step/extension. Confirm intended facing with WORLD and character ART; revise ferry seat if necessary. Preserve all earlier clearance gates, actual MARINE-21 render/build gate. Do not export or activate animation solely from point reachability. LEAD append once. No merge/deploy.
