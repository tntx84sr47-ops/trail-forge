# H14 family contact calibration — candidate, not animation approval
Coordinates from the four exact G1 GLBs on main 06342635. H10/H07/H11/NG06 own runtime rig, foot geometry and grounding; this package supplies asset-specific rest inputs, does not alter their code. NG06's adult real skinned-foot result (#1380 comment 7641352351) is independently matched: skin mask counts 1216/1214 and adult ankle-axis box within 0.0001 mm of their result. Read raw POSITION/JOINTS_0/WEIGHTS_0 for each H_Skin primitive with actual 53-joint names and accumulated rest TRS (near-unit scale; H16 independently proved bind replay). Mask is foot+ball weights >=.5, same definition as adult NG06 (no toe bones in this skeleton). Rest ankle axes are model axes translated to ankle, not rotated local MH bone axes. Physical-side mapping game L->MH r. No actual animated skin replay for these family files. No boots or shoe sole inferred; use new measurements once H08 fits wardrobe. 

`familyFootCalibration(receipt, request)` delivers independent left/right boxes, actual 3D segment lengths and rest offsets, rejects wrong exact asset, shoe surface, rig, basis or axis mapping. Caller must authenticate actual loaded blob and basis and invalidate/restore legacy sole metadata; no auto mount. Use real rest offsets for an eventual rest-direction-aware solver, not just segment lengths in existing vertical-only IK. Current locomotion.ts stepLength evaluated numerically at 0.75 and 1.5 m/s using measured vertical leg length only, for comparison, not new authored cadence or permissions: 
```json
[
  {
    "id": "adult-male",
    "legM": 0.8537824282124358,
    "verticalM": 0.8475082395276053,
    "stepAt075M": 0.4370178266750327,
    "stepAt15M": 0.5830837585585396,
    "soleDepthMm": 71.51007065708225
  },
  {
    "id": "adult-female",
    "legM": 0.750428320896676,
    "verticalM": 0.7454957942550025,
    "stepAt075M": 0.38441508484011216,
    "stepAt15M": 0.5128994261413689,
    "soleDepthMm": 68.22587863166113
  },
  {
    "id": "child",
    "legM": 0.5912261707579143,
    "verticalM": 0.5849768878969694,
    "stepAt075M": 0.3016434723352691,
    "stepAt15M": 0.40246278036773275,
    "soleDepthMm": 50.63272817783571
  },
  {
    "id": "toddler",
    "legM": 0.36244713683857943,
    "verticalM": 0.35800904851702,
    "stepAt075M": 0.1856340862133734,
    "stepAt15M": 0.247679188580015,
    "soleDepthMm": 34.76727298109217
  }
]
```
Existing solver min leg factor .45 already clips toddler vertical .358/.8 below .45; fixed lift, pelvis and reach limits also need age-aware review by H11/NG06. Do not increase speed, change player permissions, or assign adult carry/mount animations. H10/H11 integrate one shared adapter/solver, H16 compare actual barefoot and fitted footwear contact on flat/turn/stairs. Recompute once H07/H08 change geometry. 56 exact function checks passed in V8; not Node CLI, game, Blender, gait or contact validation. Suggestions #363: use pinned measured family values rather than adult shoe boxes; no new controller or parallel art; H01 shared starter first.
