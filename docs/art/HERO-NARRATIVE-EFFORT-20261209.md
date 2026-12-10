# HERO-PERF-05 — effort-related standing gestures and restrained comparison
Claim #1009, draft #1010. Previous b890dd6134c0d3a3e368835c5ebb87ce4af2f24d. No changes to existing curves, age profiles, body/garment #935, face #937, IK/contact #826/#877, physics, runtime, main or deployment.

## Authoring
Three original optional gestures, not a load simulation or an authoritative fatigue/weather state. Standing, free hands, no contact or props. Existing breathing/idle overlays must be excluded, not double-applied. Motion is upper body only, neutral endpoints, existing monotone C2 interpolation, local pitch X/yaw Y/roll Z, xyzw q_y*q_x*q_z. No root, lower-body, facial, finger, or wrist channels in the new gestures. 
| Beat | Duration | Inspection timestamps | Default fade |
|---|---:|---|---:|
| recover (settle after effort)|7.4s|1.55,3.70,5.80|.85s|
| wind (react to gust)|5.8s|1.12,2.10,3.90|.85s|
| prepare (collect oneself)|5.2s|1.20,2.40,3.60|.90s|
107 additional time/angle knots, 315 total across nine original beats; 51.3s total original beat durations. No automatic use triggered by actual stamina or weather, no age variants newly authored for these three. 
## Risk-driven comparison
#935 reported canonical cloth audit on existing six motions: resolve retained 68 area ratios <.15, greeting maximum face expansion 9.4338; actual matched skinned playback still pending at last acknowledgement. This is NOT a garment fix. Provide separate optional `sampleReducedPose` for resolve/greeting, strength=0 exact existing B, strength=1 reduced. Shoulder scale .82, elbow .78/.80, wrist .90, neck unchanged. Keep timings and original A/B data. Compare original/reduced at resolve 1.65/2.75/3.6s and greeting 1.4/2.05/2.6s; use actual skinned playback to determine if gesture loses expression or garment improves.
| Metric (sampled original -> reduced) | Resolve | Greeting |
|---|---:|---:|
| Maximum wrist displacement from neutral m |.441798 -> .367848|.500644 -> .423942|
| Maximum elbow rotation deg |60 -> 46.8|61 -> 48.8|
| Maximum shoulder rotation deg |24.947 -> 20.478|34.212 -> 27.981|
| Peak joint speed deg/s |98.210 -> 76.604|109.023 -> 87.218|
Wrist displacement down ~16.74% /15.32%. Forward kinematics on actual pinned portable skeleton, not collision or skinned face area evidence. No claim 68 compressed faces or expansion has improved.

## Actual checks
Exact fetched effort source blob 9e4c29e91b87e9586b18d7eead27ead395fe4b7d and portable glTF blob c343cb865887a248614cc2e1e235a1938fbd779b. Audit function executed on fetched code in JS isolate, not Node CLI. 273834 assertions, 22095 source quaternion samples for new gestures, 147 interruption schedules at 240 Hz, original equality at strength=0, unit quaternions and neutral endpoints, fixed sampled core/hip/knee/ankle positions, wrist physical-side checks. Peak default fade rates recover 54.181, wind 62.310, prepare 76.328 deg/s. Peak source head delta wind 17.199 deg slightly exceeds .30rad source warp cap; actual absolute web head composition/skin not certified. 
11-clip portable export: 9 distinct original gestures + 2 named comparison candidates, 62 channels, 350572 raw added bytes, 62748 subframe comparisons at 60Hz, 83733 checks, maximum normalized-linear interpolation approximation .014284deg. Original nodes/skins/meshes/animations/buffers unchanged. Optional comparison labels in extras, not an approved production pack; no duplicate heavy mesh committed.
`HERO-NARRATIVE-EFFORT-POSES.svg`: actual joint-position projections at 15 timestamps, 30 front/side panels, overlaid original/reduced in first two rows. Schematic head and hand direction only. Not actual skin/cloth render or motion-capture proof.

## Reproduction and handoff
```
node data/art-manifest/hero-narrative-effort.test.mjs /tmp/hero-perf-input.gltf
node data/art-manifest/hero-narrative-effort-export.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-eleven.gltf
```
Input exact blob above, output refuses overwrite. CLI committed but not run as Node here. No Three.js playback, Khronos validator, native import, physical Apple tests, measured frame time or visual acceptance. #935 owns actual web adapter/skin/garment, #826/#880 native pipeline. Preserve previous mapping and explicitly omit unsupported wrists. Review gate from HERO-PERF-03 remains required; no existing gait, mounted, combat, tool/contact or overlay ownership changes. 
Suggestions #363: prioritize actual matched original/reduced resolve and greeting inspection; compare garment compression and expansion before deciding whether reduced gestures are desirable. Next significant motion work should be based on playback defects, not just more numeric tests. No production hook.
