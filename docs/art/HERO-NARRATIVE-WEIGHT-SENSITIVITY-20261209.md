# HERO-PERF-07 — isolated weight sensitivity and held-out locomotion regression
Claim #1009, draft #1010. Prior checkpoint 2d13c493d7f2e43a7e7da87a876f44954f801cd8. Exact older portable input blob c343cb865887a248614cc2e1e235a1938fbd779b; not the latest #935 web garment. This is diagnostic only: no GLTF bytes, authored animation curves, asset weights on disk, game runtime, native import or another agent branch changed. Do NOT promote this global reassignment.

## Hypothesis
140 of 2732 cloth vertices carry exactly two active weights (core and same-side elbow); 70 each side, all located around Y .846–.912m, touch 214 of 4840 cloth triangles. In transient evaluator arrays, move fraction f of existing core weight to same-side shoulder, retain elbow weight and total. Compare f=0,.25,.5,.75,1. Restore original arrays. No rig structure change. Bind discrepancy vs baseline max 3.319e-8m. The fraction is of existing core weight, not total vertex weight. 
Nine existing B gestures at ~15Hz, 779 frames per variant, 18851800 face/time comparisons. Thresholds are diagnostic: area ratio <.15 or >3. Not a collision, self-intersection, or skin quality certificate.
| Transfer fraction | Low samples | High samples | Min ratio | Max ratio |
|---:|---:|---:|---:|---:|
|0|192|588|.020600|9.307281|
|.25|132|568|.042350|9.307281|
|.5|153|532|.028758|9.307281|
|.75|126|419|.033744|9.307281|
|1|20|384|.050837|9.307281|
Full transfer aggregate low -89.58%, high -34.69%, but resolve low 7->13 and min .07923->.05084. Greeting low 31->7, high 138->87, min .02060->.12809, max stays 9.30728 (outside targeted faces). Recovery/wind/prepare/relief/hesitation low threshold crossings eliminated in sampled frames; not visual acceptance. Dawn/listen stay zero. Strong support that specific weight distribution materially influences some defects, not proof of sole cause. Nonmonotone response and remaining high excursions demand independent mesh/weight/topology review.

## Held-out actual embedded clips
Extended diagnostic evaluator source blob a26d941a480c39b431117fd7374c4f3950efe1ca to read embedded LINEAR translation channels and shortest-arc quaternion slerp, using actual Idle/Walk/Run/Grip accessors; these clips were not used to choose the fraction. 378 samples per variant at ~60Hz including endpoints, 3659040 face comparisons. Not motion-capture or device playback.
| Clip | Low baseline->full | High baseline->full | Min baseline/full | Max baseline/full |
|---|---:|---:|---:|---:|
|Idle|0->0|0->0|.39492|2.69845|
|Walk|281->273|315->301|.009152|4.70654|
|Run|213->222|553->440|.018925|7.69672|
|Grip|0->0|0->0|.39494|2.69844|
Walk/Run low combined 494->495, high 868->741. Run worsens low count: hard nonregression FAIL. Worst faces unchanged. CSV HERO-NARRATIVE-LOCOMOTION-HOTSPOTS.csv lists exact zero-based Cloth indices and six face-vertex rows: Walk face4717 at .09857143s, Run face4664 at .39804878s. Both use core+knee.L only, no hip influence; all left-side lower-leg positions. Distinct from shoulder diagnostic. No lower-body edits or proposal to globally transfer knee weights. Route asset owner for localized validation. 
Total 22510840 face/time ratios across two studies. JS isolate evaluated actual fetched module bodies and binary glTF; Node CLI committed but not run here. No nonfinite ratios. Original primitive arrays restored after each study. No physical device, native/GPU rendering, collision, actual garment appearance or latest web rig tested.

## Reproduce
```
node data/art-manifest/hero-narrative-weight-sensitivity.test.mjs /tmp/hero-perf-input.gltf
node data/art-manifest/hero-narrative-weight-heldout.test.mjs /tmp/hero-perf-input.gltf
```
Pin input blob above. #935 owns web/neck P0. Correction to prior routing: PR #826 is horse lane, not confirmed owner of this portable hero source; previous comment there was misrouted. LEAD/#874 please identify current hero asset owner and approved asset pin; ask independent #877/#880 only within their existing claim scope. No competing asset correction or production integration. 

## Per-commit Suggestions (#363)
- a4710951034033a5717b5da2110ade09d144bb35: use controlled fraction sweep rather than lowering motion amplitude; do not adopt best aggregate without held-out tests.
- afdbfdbcc465424ffec3b3642fa6cc26e910e271: preserve actual embedded translation and shortest-arc rotation sampling in diagnostics; verify native interpolation separately.
- b6955a06b9715e377df5e03d17dd45c829a771e3: reject global full transfer due Run/resolve regressions; retain original asset.
- 0ab36702c4393edec2f388a554f353729edbc90a: route lower-leg core/knee hotspots to correct asset owner; no generic lower-body reweight.
- This documentation commit: freeze exact evidence and prioritize real visual comparison and local asset-owner correction, not more unvalidated choreography.
