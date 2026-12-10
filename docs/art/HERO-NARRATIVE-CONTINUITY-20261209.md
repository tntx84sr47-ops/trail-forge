# HERO-PERF-02 — continuous motion and interruptible story beats
Claim #1009, draft #1010, continuation of 6a68ce4a40c7ef423b0d4ccf1bad095fd1eaeac6. #935 body/render owner acknowledged in issue thread; no modifications to their branch or face/IK/locomotion/production. Original curves and exporter remain unchanged as A baseline.

## B candidate
Source `hero-narrative-continuity.mjs`, exact Git blob 04157d38400e867d765384d0ea8043f79e8d02ad. Same 107 authored angle knots and durations. Local Euler degrees pitch(X), yaw(Y), roll(Z), converted to xyzw q_y*q_x*q_z. Monotone quintic Bezier with internal tangent 0.9*min adjacent same-sign secants, zero tangent at extrema and endpoints. P1/P2 and P3/P4 enforce zero second derivative at joins; ordered control points ensure no angle overshoot. No lower-body, finger, facial or root channels. Nonlooping, neutral start/end. Weight is angle amplitude, not glTF additive semantics. Only use a compatible identity-rest skeleton for absolute review playback.
- dawn 6.4s: compare 0,1.45,3.75,5.35,6.4; moving in-between 1.12,2.62,4.12.
- resolve 5.8s: compare 0,1.65,2.75,4.1,5.8; moving in-between 1.25,2.35,3.25.
- relief 5.4s: compare 0,1.95,3.25,4.4,5.4; moving in-between 1.4,2.55,3.85.

## Actual numerical A/B
Fetched original and candidate source from GitHub, evaluated exact function bodies in JavaScript isolate, not Node CLI. Audit 275435 assertions on pre-default candidate cfa59cfd9ec2ece1aebe190df08078211513e6d7 (curve logic unchanged by default update); 155820 angular-rate checks on final blob with actual default interruption API. All 107 authored poses preserved; 71/219 interior scalar-axis knots now have nonzero tangent rather than forced stop. At 240 Hz, adjacent per-joint sampled speeds <1 deg/s: 5844 -> 4142 (-29.1%); this includes intentional stillness, not a measurement of actual perceived pauses.
| Beat | Old peak deg/s | New peak deg/s | Slow samples old/new |
|---|---:|---:|---:|
| dawn |64.4304|56.9740|1899/1237|
| resolve |102.6263|98.2101|2281/1628|
| relief |33.4212|32.0816|1664/1277|

## Interruptible review adapter
`interruptedPose(name,seconds,cancelAt,fadeSeconds)`: latch first cancellation timestamp, keep original clip clock moving, quintic fade to neutral (zero envelope derivatives at start/end). Review defaults dawn .75s, resolve 1s, relief .5s; 49 evenly spaced cancel timings at 240Hz, sampled peak 64.696/133.926/60.891 deg/s. Explicit .5s resolve fade peaked 232.136 deg/s, not recommended. No universal bound for arbitrary time/weight/clip, and no repeated-cancel state machine. Gameplay input/control must not wait for visual fade; contacts, held tools, mounted, combat, locomotion or new authoritative action excluded from this layer. When excluded, runtime owner must choose a safe transition; no claim that simultaneous blend is contact-safe.

## Bake / visual handoff
Exact #826 complete-body glTF input blob c343cb865887a248614cc2e1e235a1938fbd779b. 104592 checks at 30/60/120Hz, normalized-linear quaternion interpolation at quarter/mid/three-quarter intervals vs continuous sampler; no assertion about engine interpolation implementation. Max angular error 0.043320/0.010837/0.002713 deg; new raw buffer bytes 50204/100124/199964. Recommend 60Hz review bake, 30Hz optional budget alternative pending visual review. Original nodes, meshes, skin and existing clips unchanged.
Run on clean branch with pinned input:
```
node data/art-manifest/hero-narrative-continuity.test.mjs
node data/art-manifest/hero-narrative-export.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-A.gltf
node data/art-manifest/hero-narrative-continuity-export.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-B.gltf
```
Both output files have same clip names by design; separate assets, not combined. CLI commands committed but not executed as Node in this session; audit functions executed on retrieved sources. Neither output is committed as duplicate heavy geometry. #935 can consume B function directly for same-hero matched playback; use fixed camera, age, lighting and outfit and capture full motions (keyframes alone cannot show timing improvement). Review hands, shoulder/neck silhouette, cloth deformation, gait handoff. No real skinned render, Godot import, glTF validator, Apple device benchmark or independent acceptance here.
HOOKS none. Suggestions #363: keep original baseline, compare real A/B and adjust authored gestures before any integration. No main or deploy.
