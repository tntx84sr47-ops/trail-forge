# HERO-PERF-01 — quiet narrative performance, 2026-12-09
Claim #1009, owner canon #181, base main 1d03ed1301988f1d044de52d96afc51be8ea8c7b. Isolated additive ART lane. No changes to #935/#890 body/garment, #937/#910 face, #826 portable asset source, #877 independent QA, gameplay, camera, native runtime or hot files.

## Authoring
Three original optional standing story beats: dawn (6.4s: asymmetric observation of horizon); resolve (5.8s: glance down, raise hands independently, then look up); relief (5.4s: small shoulder/neck gesture and release). 107 explicit time/angle knots across 17 clip-specific upper-body tracks, neutral start/end, C2 quintic interpolation in authored angles. Only neck, bilateral shoulders/elbows/wrists; no root, legs, face, fingers, objects, locomotion or forced story progression. No mocap; authoring is a first motion candidate, not final animator approval. Hand contact, expression, clothing and body language at teen scale require the respective owners' review. Rest-relative source is not an additive layer in glTF; review clips are absolute local rotations on the compatible identity-rest rig.

## Actual tests
Source blob 2d28e7cd7e75447051cea1a228c4cabd0537d346 fetched back from GitHub. JS isolate executed the exact function bodies (module exports stripped only for evaluation), with the same audit function committed in `hero-narrative-performance.test.mjs`. 252327 assertions; 71763 quaternion samples across 0/.35/1 weights and 240 Hz; max norm error 4.45e-16. Sampled peak angular rates: dawn 64.4304 deg/s, resolve 102.6263, relief 33.4212; near-knot finite difference max speed 0.00000420 deg/s and max quaternion second-difference norm 0.000582/s². These are mathematical checks, not aesthetic quality measures. CLI Node test entry point committed; Node CLI execution not observed in this session.
  
Export function exercised on fetched actual complete-body glTF blob c343cb865887a248614cc2e1e235a1938fbd779b from #826 branch (existing Idle/Walk/Run/Grip). 12076 checks; 5993 serialized rotation samples; max Float32 norm error 3.15e-8; 3 additional clips, 17 channels, 100124 raw animation bytes before base64. Nodes, meshes, skins, original buffers and original clips exactly unchanged. The input file is not modified, and CLI refuses to overwrite output. The output is generated locally, not committed as a duplicate heavy mesh. No Khronos validator, Godot import, Three.js playback, physical iPhone/M2 tests or performance measurements were executed.

## Evidence
`HERO-NARRATIVE-PERFORMANCE-POSES.svg`: 12 sampled poses, 24 front/side skeleton projections; exact local translations/parent hierarchy from the above glTF. At these sampled poses core/hip/knee/ankle positions match neutral exactly (0m difference). Schematic head circle and direction indicator, not facial anatomy. Bone study only; not a rendered/clothed hero, contact or collision proof. Do not infer visual quality from these metrics. Because each key has zero derivatives, overuse of keys could create noticeable pauses; review pacing in actual playback before acceptance.

## Reproduction
On a clean checkout of this branch:
```
node data/art-manifest/hero-narrative-performance.test.mjs
git show art/hero-portable-gltf-20261208:data/art-manifest/hero-portable-complete-body.gltf > /tmp/hero-perf-input.gltf
node data/art-manifest/hero-narrative-export.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-review.gltf
```
Verify input blob with `git hash-object /tmp/hero-perf-input.gltf`; if different, retrieve the pinned blob separately and repeat checks. For native review import the separate output into a scratch project; compare against matching neutral pose, same camera, same clothing and age. Check shoulder and elbow silhouette, wrist clearance, neck seams, frame cadence and optional early exit; the model rig is a procedural adult pilot. No story/inventory state, collision or physics integration. 

## Suggestions (#363 / LEAD)
1. Route this draft to #935/#826 for matched actual skinned playback and body/cloth/facial integration; avoid duplicate skeletons and do not promote until independent review. 
2. After model compatibility, use a single voluntary story presentation adapter; gameplay input cancels or fades out, no mandatory blocking, reward, item ownership or save change. Existing locomotion/IK takes precedence.
3. Next authoring: add distinct age/body-appropriate delivery and natural gesture overlap only after seeing the existing hero moving; replace overly deliberate stops with animator-reviewed continuous arcs. Add comparative captures and check native input latency on iPhone/M2. No assigned work to other agents without their acknowledgement.
HOOKS: none in this draft. No main merge or deployment.
