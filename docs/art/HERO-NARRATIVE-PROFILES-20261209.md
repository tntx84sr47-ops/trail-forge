# HERO-PERF-04 — visual-age performance variations and constrained neck comparison
Claim #1009, draft #1010, previous 3e905bf31d37a7169e64a91898fe751e32c31f4c. Owner canon #181. #935 reported resolve low-area garment faces A45/B68 in synthetic audit, not actual skin playback. Retain A/B and all six base gestures unchanged. This is an optional motion experiment only; age is an explicit visual review parameter, not a level, biological claim, growth endpoint, real-world age inference or gameplay mechanic. The age-70 point is an artistic elderly reference, not an approved late-life progression decision. 42 here means visual age 42 years, NOT level 42.0.

## Candidate
Six existing story beats × four reference ages (14,25,42,70) = 24 candidate variants. Same local joints/axes, no lower body, root, props, skin, face or authoritative animation changes. Profile duration factor and head/shoulder/elbow/wrist amplitudes blend C1 across ages; time warp u+b*u*(1-u), derivative strictly positive for |b|<1, independently offsets joint group anticipation without changing endpoints. Age 25 has identity parameters and preserves the existing curves. Example 14 brisker and slightly larger motion, 42 measured, 70 more deliberate; optional artistic choices, not inherent traits or universal aging. No new height, collision, XP or age cap.
| Visual age | Total six durations s | Peak sampled joint speed deg/s | Largest difference vs adult at normalized time deg |
|---|---:|---:|---:|
|14|30.268|117.774|11.940|
|25|32.900|109.023|0|
|42|34.874|94.416|7.509|
|70|40.796|69.896|16.703|

## Web neck comparison
Optional webHeadLimit flag limits source neck delta only; smooth C2 radial remap, unchanged through .22 rad, reaches .30 rad at .38 rad. All non-neck channels unchanged. Max sampled head delta over all reference ages 27.354 -> 17.189 deg. This does NOT certify absolute composed web head rotation (baseline may be nonidentity) or seam/skin safety. #935 should use matched captures to choose whether to use it; don't silently replace artistic full-range motion. Existing .30 rad warp cap is a separate implementation concern.
Sample full-range and limited at age 25 listen t=2.05s; dawn t=1.45/3.75s. Age comparison at equal normalized time: e.g. greeting t=.42*profileDuration, resolve t=.33/.47*duration. For garment risk inspect actual resolve A/B at prior times, then age variants separately. No request to change garment or source curves.

## Actual tests
Exact profile source blob cfd5c735c476485cde2e22fac175b4a571af1620 fetched and evaluated with existing modules in JS isolate. 692878 assertions: 189180 sampled source quaternions, 44818 exact adult matches, 53550 adjacent-age comparisons at quarter-year steps, 33355 head-cap samples, endpoint/finite/unit/velocity checks. Cap derivative continuity sampled at both joins; max difference 3.903e-9. No physical perception/skin test.
Profile interruption defaults: dawn .85, resolve 1.25, relief .65, listen .85, greeting 1.35, hesitation .9 seconds × profile tempo. Exact fetched fade source blob 75d773a791922414b8f6c91456760b6df3a780bf evaluated, 754175 rate checks, 7 ages × six beats × 25 cancel times = 1050 schedules at 120Hz. Peak sampled 132.5171 deg/s. Only unweighted full-range default schedule tested; no guarantee for other arbitrary fades or authoritative transitions. Caller latches first cancel; immediate input must not wait for presentation fade.
Actual portable input blob c343cb865887a248614cc2e1e235a1938fbd779b, 60Hz export and normalized-linear subframe checks, five packs independently (four ages + age25 web-limit):
| Variant | Raw added bytes | Max sampled approximation deg | Checks |
|---|---:|---:|---:|
|14|173016|.016104|41331|
|25|187600|.014284|44823|
|42|199144|.011340|47587|
|70|232788|.007011|55643|
|25 limited|187600|.014284|44823|
Total export checks 234207. Original meshes/nodes/skins/buffers/animations preserved. No claim of runtime memory or frame time. Packs separate; names repeat across packs, so compare independently rather than load all into same rig. CLI generates output without overwriting, no duplicate heavy asset committed. No Node CLI, Godot, browser, Khronos validator, physical Apple tests or actual skinned render executed in this session; audit functions executed on fetched source. 

## Reproduction
```
node data/art-manifest/hero-narrative-profiles.test.mjs
node data/art-manifest/hero-narrative-profile-fades.mjs
node data/art-manifest/hero-narrative-profile-export.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-age14.gltf 14
node data/art-manifest/hero-narrative-profile-export.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-age25-limited.gltf 25 web-limit
```
Verify pinned portable input blob before export. For age42/70 use separate output files. Web reviewer can import sampleProfilePose directly; basis/physical-side mapping from HERO-PERF-03 remains required, wrists excluded on current web rig. No production hooks. #935 owns actual visual body/garment integration and has acknowledged prior pin. Suggestions: compare full sequences at matched age and outfit, don't interpret numerical improvement as actual visual improvement; prioritize resolving observed cloth defects before adding further motions. No main/merge/deploy.
