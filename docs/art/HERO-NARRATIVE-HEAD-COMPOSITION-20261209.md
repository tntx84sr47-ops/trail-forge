# HERO-PERF-09 — composed local head rotation review
Claim #1009, draft #1010, previous 13391feac0a6054d16c2f9a49c9652970b5bb382. Owner P0 neck silhouette remains #935 scope. No edits to their lab/neck geometry, no body/face/production hooks, no competing overlay state machine, no changes to authored motion or existing age profiles.

## Concrete source issue
Inspected #935 branch actual web hero-adult.ts cc58f0d16b9bdbb1ece772a7109977d8b12b09e8, pose.ts df17b92ffc8bb74e8b9223b46d947c60805a42de, hero-vertical-lab.ts 7a41977b1f03d559111c990aec8f6d0ba6fb83cb. Poser default relaxed idle target: head yaw sin(t*.7+seed)*.12 rad; web L/R shoulder rolls +.08/-.08, elbow pitch -.15. These are target values, not captured eased pose or actual scene graph. Existing neck warp clamp .30 rad described in PERF-03; current neck-root P0 geometry and actual limits must be reviewed by owner. Earlier source delta cap does not guarantee composed local head rotation. 

## Pure optional comparison
`compareHeadComposition(baseline,sourceDelta,basis,cap=.30)` in hero-narrative-head-composition.mjs, blob 6c019ed9b5beb8ffec793d0b7f0fc19483766439. Normalize xyzw quaternions; map delta by basis conjugation then compose after baseline. Compute feasible endpoint along the shortest delta arc from baseline using dot identity A cos(x)+B sin(x); C2 soft saturation near endpoint, never amplify requested delta. If captured baseline itself exceeds cap, report baseline-outside and preserve baseline unchanged (not safe to label as within cap); never override authoritative pose. This is optional visual comparison only, not a mandatory neck limiter or physical neck fix. Soft saturation can alter emotional read and turn timing; compare actual full-range and limited playback before adoption. C2 with respect to delta magnitude on fixed arc, not a global C2 claim across changing baseline/basis/axis.
 
## Exact source audit
Executed fetched module functions in JS isolate. 83475 fixed source-derived baseline samples (5 yaw targets, 4 ages, 6 beats at ~120Hz), 6633 additional effort samples, 3150 generic quaternion/basis combinations including 900 outside-baseline cases. 266223 assertions. Source-only cap composed exceeds .30 in 6801/83475; full source without cap 10389. Maximum source-only composed .418499rad (23.979°), full .593188rad (33.987°); baseline-aware comparison .300000rad (17.189°), 0 cap failures in valid-baseline sample set, 18566 limited samples. Baseline preserved at endpoints and blocked cases. General sign-invariance checked. No visual or skin test.

Dynamic source-derived yaw sweep: 66780 frames, 4 phases, 4 ages, 6 beats at ~120Hz, existing physical-side map and identity comparison basis. Source-only composition 6438 over-cap; new 0. Full range max .586565rad, new .300000rad. Peak sampled local head speed 1.247747rad/s (71.49°/s), includes animated baseline. 66972 mapping/handoff checks; 14290 additional committed fixture/summary verification checks. Exact persisted dynamic test blob fd09f289d30c4a7acd3481d4a737e3b8f96607e4 and fixture blob 0c50393f6a8f71ecdbde5f236ea6064563a80427 re-fetched and executed.
Total checks 347485 (assertions/verification operations, not frames or render checks).
120 deterministic full/limited local joint fixtures, source/baseline/full/limited quaternions, omission metadata, explicit age/beat/time. These are expected values for controlled equal-axis comparison, not actual web graph captures; don't infer arbitrary basis is identity.

## Actual integration handoff (#935)
Keep your existing adapter/ownership. Optional read-only helper usage after capturing actual authoritative local head quaternion and verifying basis:
```js
const mapped = mapNarrativePose(source, capturedBaseline, verifiedBasis);
const head = compareHeadComposition(capturedBaseline.head, source.neck, verifiedBasis.head);
if (head.status === "baseline-outside") {
  // Flag review blocker; leave authoritative head unchanged.
} else {
  // In limited comparison only, use head.rotation instead of mapped.rotations.head.
}
```
No offsets accumulated. Restore original baseline before next authoritative update, same clip clock and frozen matched body/age/lighting/camera. Apply before existing upper garment sync and neck bridge sync. Do not use if contact/tool/mount/combat/locomotion/other overlay active; reviewEligible must gate. Source wrists remain omitted on current web topology. Compare listen and dawn at same age 14/25/42 and matched normalized times; full-range may still be artistically superior after geometry correction. Inspect neck profile, collar clearance, shoulders, skin seam and identity of face. Report actual captured baseline/basis and final head angle, frame timestamp, exact asset+lab pins, actual screenshots/video. No claim this solves neck shape. No device/Godot/browser execution, Node CLI not executed in this session. 
```
node data/art-manifest/hero-narrative-head-composition.test.mjs
node data/art-manifest/hero-narrative-head-dynamic.test.mjs
```

## Suggestions per commit
- dc53c429a0448e04356447d18ecbd6bdc25492ad: distinguish source delta cap from final local rotation; preserve baseline and flag blocked pose.
- 65d94d03bdb7dfd294909297adfc22b152106059: use source-derived nonidentity baselines and generic quaternion/basis tests; do not confuse target with measured scene.
- e6ed885fcd3726a6c0b7991316aaa8562b90595b: share deterministic reference fixture quaternions for adapter debugging instead of another web lab.
- 89f8c794eabf142d6452f62e99e8461aa60ba2bc: reproduce dynamic baseline and fixture audit on owner branch before actual render.
- This report: P0 next actual matched skinned playback with #935 and owner approval, not more old-mesh reweight sweeps. No production promotion or merge/deploy.
