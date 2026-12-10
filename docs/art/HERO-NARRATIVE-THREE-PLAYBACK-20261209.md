# HERO-PERF-12 — actual Three r187 CPU playback and idle interaction
Previous 6e590368474e86447bdcf02e82a814d6bb1f2ac8; #1009 / draft #1010. No actual web adapter receipt after PERF-10. Narrow authoring/export consumer check only. #935 and proposed agent08 retain actual model integration; QA-B/QA-E independently accept. No new clips, runtime state, model edits, integration lab, source rig or production changes.

## Provenance
Frozen #874 input commit aaa9db6e7baa6ff7ace96b17a123c8bea9778794, actual portable body blob c343cb865887a248614cc2e1e235a1938fbd779b. Fetched upstream mrdoob/three.js r187 build/three.core.js blob 0ee9b6d588348c3177b91d6093cfe8b167778db8; executed genuine library in JS isolate with only ESM export replaced by return of actual classes, REVISION 187. Reconstructed appended document with existing authored functions and exporter. Explicitly decoded actual binary accessors and constructed Bone/Group/Skeleton/SkinnedMesh and QuaternionKeyframeTrack/VectorKeyframeTrack/AnimationClip. Used real AnimationMixer and SkinnedMesh.applyBoneTransform. No mock animation math on engine side, but this is manual reconstruction, NOT GLTFLoader.parse, full renderer, GPU, browser, Godot, physical Apple run or actual current web hero. Test source persisted; Node CLI not executed. Client package owns three ^0.187.0, root does not. Repro scripts use createRequire anchored at client/package.json, assert r187, no dependency changes.

## Isolated playback
11 clips (nine originals + two reduced comparisons), 121 times each = 1331 snapshots; 58564 joint quaternion comparisons across all 44 joints; 261968 vertex comparisons (4678 actual vertices at 56 poses including bind); 484 stopped-action joint reset checks. All sampled source parity within .1deg; max .014174007deg in greeting. Maximum CPU skinned position discrepancy vs prior independent CPU LBS at identical mixer joint pose 4.996e-16m; neutral parity 0m. This validates equivalence of the CPU implementations, not visual quality or direct GPU precision. Existing geometry defects remain, reduced motions not accepted as fixes.
| Clip | Tracks | Max sampled angle error deg |
|---|---:|---:|
|dawn|5|.005426|
|resolve|7|.008352|
|relief|5|.004199|
|listen|5|.006347|
|greeting|6|.014175|
|hesitation|6|.004412|
|recover|5|.002452|
|wind|5|.007159|
|prepare|5|.005185|
|resolve_reduced|7|.006515|
|greeting_reduced|6|.011340|

## Actual mixer idle interaction: concrete integration counterexample
Frozen embedded Idle played together with each of nine original narrative clips, both standard nonadditive actions at default unit weight, five idle times × seven progress values = 315 paired samples; no actual live web pose controller. Tested untargeted joint rotations/positions and recovery after stopping narrative while Idle stays active (26005 comparison checks). Both exactly unchanged/restored in this fixture. However overlapping absolute rotation tracks are normal-blended, not rest-relative composed. Compared against intended baseline * sourceDelta (identity basis on portable rig).
| Clip | Max difference normal blend vs intended composition, deg |
|---|---:|
|dawn|11.845|
|resolve|33.116|
|relief|11.226|
|listen|13.177|
|greeting|34.075|
|hesitation|18.337|
|recover|15.574|
|wind|17.567|
|prepare|19.490|
Even at neutral narrative endpoints, normal blend differs from Idle by up to 3.574deg. This is expected Three behavior, not a library bug. **Do not simply activate both absolute clips and assume correct additive gesture.** For existing web owner use captured baseline and verified basis with read-only PERF-10 snapshots; preserve existing gate and restoration. Native owner choose supported additive conversion/layer only after actual importer/playback verification; no blanket recommendation to change blend mode (no additive conversion or crossfade test here). Normal playback alone is appropriate for isolated inspection. This is not proof of actual visual defect in integrated game.

## Repro and next
After installing existing locked client dependencies, using pinned glTF input:
```
node data/art-manifest/hero-narrative-three-mixer.test.mjs /tmp/hero-perf-input.gltf
node data/art-manifest/hero-narrative-three-idle.test.mjs /tmp/hero-perf-input.gltf
```
347021 total quaternion/position/reset comparison operations; not GPU frames. Actual audited function bodies executed in isolate before header-only client dependency resolution changes. No official CI/Node execution, actual renderer, native import or physical device. Priority: #935/08 integrate exact catalog into actual matched skin proof, send clip/time/basis/asset pins and screenshots/video; no further speculative variants. #880/agent10 can use exact export and validate native imported animation semantics. No main/merge/deploy.

## Per-commit suggestions
- 28a31e40fe31f496886360a1ad2c1005184d3c92: compare actual consumer interpolation and CPU vertex parity before judging visuals; use real GLTFLoader/native smoke next.
- a7f0432f0bdc37b53c8d60fdec5793cb1a007e6c: do not mix absolute narrative tracks and Idle as if additive; preserve baseline, stop and restore, actual transition test needed.
- 4cee36d440c24fb0b7b9e4766cb80bfa47da9617: reuse client dependency and assert revision; do not add root duplicate.
- ae9e72f3fedf14bc601dc04030dee60624cebb77: same client resolution for idle interaction test.
- This report: route to existing owners, accept only actual integrated visuals and devices separately, no parallel runtime system.
