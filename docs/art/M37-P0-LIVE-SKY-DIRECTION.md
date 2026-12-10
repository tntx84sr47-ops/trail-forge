# REAL-1 P0-1 — live sky direction is translated with player position
ART M37 #936, claimed in comment 7571876555. Base inspected main 1f235c2f30fbac531d6adff1180251129e6f054f; sky.ts blob f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf, main.ts 61e2a8f2164f7a7ed5f7211e44b23b53b6c21004. No other open issue/PR mentioning sky.ts found at claim; LEAD owns file, no edits to it. Existing native P0 still BLOCKED, optional web bridges remain PARKED.

## Concrete existing defect and minimal proposed HOOK (LEAD ONLY)
createSky() builds a SphereGeometry radius 900 and each update moves skyMesh.position to the passed player position (main passes character.root.position). Its vertex shader computes absolute world point; fragment calls tfSkyColor(normalize(vWorld)), so the direction used by gradient, panorama UVs, sun glow and horizon depends on world translation. For an ideal sphere point R*d at center C, old input is normalize(R*d+C), not d. This is a coordinate-space defect directly in existing live sky code, not a proposed new feature. Effect in game has not been seen.

In client/src/render/sky.ts, only the skyMat vertex shader, one replacement hunk:
```diff
-        vec4 w = modelMatrix * vec4(position, 1.0);
-        vWorld = w.xyz;
+        vWorld = (modelMatrix * vec4(position, 0.0)).xyz;
```
Keep existing gl_Position, fragment shader, shared SKY_GLSL, camera and water interface unchanged. Using homogeneous w=0 removes translation, retaining model rotation/scale. Existing sky mesh has no additional authored deformation; this fixes dome-centered direction, not parallax or camera-offset design. No new renderer, material, texture, lights or pass. LEAD must apply and compile this one hunk, check any recent source change and use same scene before/after.

## Actual source witness
Fetched exact pinned source and Golden metadata blob d28b8cad21229e87efb2e105cddf26d620e64cb3. Verified five source anchors: SphereGeometry radius 900, world-point calculation, varying assignment, fragment normalize, skyMesh.position.copy(cameraPos). V8 executed numeric comparison using actual exported (px,gy,pz) for dome centers, ideal-sphere upper hemisphere sampled every 5 degrees azimuth/elevation (72 x 19, 1368 per spot, 4104 samples total; zenith repeats by design). Ground y is a representative exported center, not an actual recorded character root. This isolates the homogeneous translation defect, not rasterization.
| Spot | Center x,y,z | Mean old angular error | Max sampled old | Max corrected |
|---|---|---:|---:|---:|
| golden-camp | 8.3205,10.74,-5.547 | 0.701693 deg | 0.934263 deg | <=1.1e-14 deg |
| golden-river | 242.58,5,-42.0999 | 13.057774 deg | 15.879677 deg | <=1.1e-14 deg |
| golden-market | 299.6594,5.68,-94.8337 | 16.596448 deg | 20.443623 deg | <=1.1e-14 deg |

Reproduction: for each above center C, elevation 0..90 step 5, azimuth 0..355 step 5, let d=[cos(el)*cos(az), sin(el), cos(el)*sin(az)] (radians), p=900*d. Compare angle(d,normalize(p+C)) vs angle(d,normalize(p)), using atan2(length(cross),dot). Corrected residual is floating-point noise. This is actual numeric evaluation of the two expressions, not actual image evidence. Attempted independent isolated WebGL shader readback in local Chromium; timeout, EGL_NOT_INITIALIZED / xcb_connect errors in log. No successful WebGL, full game compile, render, performance or device evidence. No Godot in PATH; curl to official Godot download and GitHub release failed DNS; direct download unavailable. Prior Node receipt test rerun 66/66, local blobs matched c5b96199e850f0822ac14dbe2b84d44fb729069b and 79f63b8ff9069a5eade0f98e1600cdb262959c64. No change to runner or native pilot this cycle.

## Owner handoff / acceptance
P0 LEAD: apply only exact hunk if source still matches; root/client compile/build, compare real same-time sky horizon/panorama/sun and river reflection at camp/river/market, inspect both pano active and Low fallback, no exposure/weather or quality change. Use private pinned preview; no public deployment. WORLD verify route placement; QA-F visual judgement, not my source witness. Better: one world-translation-free dome direction; simpler: replace two lines, no new pipeline; faster: three matched views rather than more independent modules. Actual correction and visual acceptance pending LEAD. P0-2 resume remains source 17d8477fed86116f8893cb24236464ac346365624 and frozen WORLD c58a69474fd064d1fb5027bc399e5552cd23c738 after actual host supplied. All previous branches retained.
