# HERO-PERF-08 — lower garment sensitivity and multi-metric rejection
Claim #1009 / draft #1010, previous 3d4cb99c38b7c5310685aae2057efacc0f3ba54d. Verified #874 frozen commit aaa9db6e7baa6ff7ace96b17a123c8bea9778794 contains exact complete-body blob c343cb865887a248614cc2e1e235a1938fbd779b, identical to current portable branch file at read time. Same path returned 404 on main. #826 is frozen umbrella reference, current horse lane is not confirmed hero owner. No changes to asset files, original motion, production code, other agents, web/neck P0 or native import. Independent QA remains with its existing owners.

## Scope
454 cloth vertices (227 each side) have exactly core + same-side knee weights; 724 triangles touch them. 140 arm targets / 214 triangles from prior study. Scratch arrays only: transfer fraction of core weight to corresponding hip for leg group; retain knee weight and total, restore after tests. Test five leg fractions 0,.25,.5,.75,1 plus both arm/leg full transfer. Use actual embedded Idle Walk Run Grip channels, including translation and shortest-arc quaternion slerp. Exact fetched evaluator blob a26d941a480c39b431117fd7374c4f3950efe1ca, JS isolate. 378 sampled states per candidate at ~60Hz, 10977120 whole-cloth face/time ratios. Thresholds <.15, >3 relative to bind are diagnostic, not acceptance. Max bind shift 3.319e-8m across candidates.
| Scratch leg fraction | Walk+Run low | Walk+Run high | Idle+Grip high |
|---|---:|---:|---:|
|0|494|868|0|
|.25|499|660|0|
|.5|439|729|0|
|.75|539|980|0|
|1|638|1692|279|
|arm+leg full|639|1565|279|
50% appears best by aggregate compression, but other metrics must not regress; no promotion. Baseline vs 50%: Walk low 281→241, high315→249; Run low213→198, high553→480. Idle/Grip minimum in leg region .8955→.1570. Full transfer rejected.

## Dense local multi-metric audit
Compare baseline and .5 on 724 touched faces / 1210 unique indexed edges. Actual clips, ~240Hz incl endpoints; 1494 states per variant; 2163312 face-area ratios +3615480 edge-length ratios. Edge thresholds <.4 and >2 diagnostic. Not held-out clip content (same clips; higher-frequency and different metrics). No nonfinite values or degenerate edges. 
| Clip | Local area low B→.5 | Edge low B→.5 | Edge high B→.5 | Min edge B→.5 |
|---|---:|---:|---:|---:|
|Idle|0→0|0→0|0→0|.9372→.6220|
|Walk|168→24|328→698|1466→1128|.19369→.19204|
|Run|190→142|272→562|3602→1826|.11401→.06645|
|Grip|0→0|0→0|0→0|.93717→.62198|
Combined Walk/Run local area low 358→166 (-53.63%), edge low 600→1260 (+110%). This is a decisive nonregression failure despite improved area counts. Reject .5 as an asset fix. Counts are repeated indexed face/edge/time samples, not distinct visible defects. Area can hide anisotropic compression; use both metrics, and actual visual inspection, when evaluating asset-owner corrections. 
Total this block 16755912 face/edge comparisons. No GPU rendering, browser, Node CLI, native Godot, collision, self-intersection or Apple device measurements. No current web model claims.

## Matched visual diagnostic (actual projected geometry)
HERO-NARRATIVE-LEG-TRADEOFFS.svg: three exact times, baseline and .5, front/side local projections (12 panels); same scale, recentered around tracked geometry. Not a shaded render. 
- Walk .099909504s cloth face4656 area .005605→1.106507 (clear improvement).
- Idle 1.083333333s face4487 area .976730→.157001 (regression).
- Run .422926834s indexed edge1341/1346 length .488505→.066451 (regression).
Preserve these as regression fixtures, not as proposed modifications.

## Reproduction
```
node data/art-manifest/hero-narrative-leg-sensitivity.test.mjs /tmp/hero-perf-input.gltf
node data/art-manifest/hero-narrative-leg-edge.test.mjs /tmp/hero-perf-input.gltf
```
Pin exact frozen asset blob; tests executed as fetched function bodies, Node CLI not run here. No asset export or mutation. #935 and other ART agents retain model/garment ownership. LEAD/#874 please identify portable asset owner and approved integration pin. Recommend no further indiscriminate reweight experiments; next useful activity is actual renderer comparison or asset-owner supplied corrected mesh with independent checks. 

## Per-commit suggestions (#363)
- f73a0359b8d1aff98e4c023e912821f35746dc29: fraction sweep exposes nonmonotone leg behavior; don't transfer all core weight.
- 7de47d013215034f39db7f994fa6294e750c007c: require edge-length diagnostic as well as area, and include idle/grip.
- 735e849fd4ed524c730eb686974a593669b5fb85: preserve matched local fixtures at exact times; compare same mesh/scale/time, then actual renderer.
- This commit: reject candidate, keep original, route precise evidence, prioritize real integration/visual defects rather than more speculative weight sweeps.
