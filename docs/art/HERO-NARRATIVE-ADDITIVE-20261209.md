# HERO-PERF-14 — verified portable additive blend and interruption schedules
Previous 8ab17ba620f08cabd643711f29f13e8e2d0e0633. #1009 / draft #1010. No new integrated web receipt seen. This is a narrow consumer check for the existing portable identity-rest clips, not a new runtime controller, integration branch, rig or asset. #935/08 retain actual integration; QA/native owners retain acceptance.

## Evidence
Exact frozen hero glTF c343cb865887a248614cc2e1e235a1938fbd779b at #874 commit aaa9db6e7baa6ff7ace96b17a123c8bea9778794. Genuine upstream Three r187 core 0ee9b6d588348c3177b91d6093cfe8b167778db8 executed in JS isolate. Existing authored export functions, manually reconstructed portable bones and actual keyframe accessors as in PERF-12; no GLTFLoader execution this pass (PERF-13 independently confirmed loader playback). No authored curves or input asset modified. 
Using actual AnimationUtils.makeClipAdditive(original.clone(),0) works on this specific identity-rest, neutral-start clip family. Do not assume arbitrary target/reference pose or other asset axes. Clone before converting; glTF animation channels themselves remain absolute in exported files. Tested all nine original B gestures over 5 actual embedded Idle times ×61 normalized samples ×3 weights (0,.35,1) =8235 paired snapshots. 1516420 comparisons (local rotations, translations, stop/restore and original track values). Compare against baseline quaternion * slerp(identity, source delta, weight). Max .014172588deg. All zero-weight/neutral endpoint, untargeted rotations, translations and post-stop baseline checks exactly zero observed error; original track values unchanged. Previous normal blend counterexample max34.07453deg (PERF-12 sampled grid different; comparison descriptive, not same-grid speedup). No actual GPU or skin improvement claim.

## Interruption schedule
Actual mixer, advancing embedded Idle clock and gesture clock, explicit sampled weight schedule from earlier quintic fade work (reference age25 durations for first six; effort defaults for three). Five cancel fractions .1/.3/.5/.7/.9, 45 schedules, 10295 sampled states (~60Hz), 909920 comparisons. Weight falls from 1 to 0 while both clocks advance; no simulated input control or gameplay delay. Compare same-time captured Idle pose with weighted authored source. Max composition error .013045846deg, max sampled local joint angular speed 111.7763deg/s (resolve), max endpoint difference 4.868e-7deg, no translation changes; after stop all tested rotations unchanged to 1e-6deg tolerance. No claim of zero jerk, visual acceptance, or authority over contact/locomotion. 
| Beat | Fade s | Peak sampled local deg/s |
|---|---:|---:|
|dawn|.85|57.1754|
|resolve|1.25|111.7763|
|relief|.65|45.5326|
|listen|.85|56.8532|
|greeting|1.35|108.9739|
|hesitation|.9|73.8346|
|recover|.85|48.2561|
|wind|.85|58.9428|
|prepare|.9|63.4155|
Total 2426340 comparison operations and 18530 sampled states. Existing absolute exported clips remain unchanged. No new additive file. Use read-only catalog PERF-10 for current web poser/basis/head limiter. Additive experiment is optional for portable identity-rest mixer consumers only; full unclamped head, no actual web neck safety guarantee. Native Godot additive semantics remain unverified. All existing eligibility exclusions remain required; no actual interruption on entering contact/tool/carry/mount/combat/gait tested. 

## Repro
```
node data/art-manifest/hero-narrative-three-additive.test.mjs /tmp/hero-perf-input.gltf
node data/art-manifest/hero-narrative-three-additive-fade.test.mjs /tmp/hero-perf-input.gltf
```
Executed actual fetched test function bodies using r187 in isolate, Node CLI not executed. No renderer, device, native, game or CI run. 
Per-commit suggestions: c4bbb72f9ebab67750c9e39d1e4289bc9d7c4b6b use clone+first neutral key for exact portable rig, do not apply blind to other skeletons; 3672834f8ace8a58794457d890c71d94a5ec133a verify advancing baseline and explicit fade weights with actual owner transition gates; this report route exact evidence to integration agent, no further variant expansion until actual matched model playback. No main/merge/deploy.
