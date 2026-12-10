# HERO-PERF-19 — local sleeve vs hand diagnosis
Previous 99bbac2de02f6cd4c7e2296936a097e3bef65bb8, #1009/#1010. #890 head unchanged 57155776cef6825831f523ba825ad0601dbb9cd6 at inspection. No new cumulative model or narrative proof. Follow-up to actual shaded portable raster in PERF-18 only. Frozen portable input aaa9db6e7baa6ff7ace96b17a123c8bea9778794, blob c343cb865887a248614cc2e1e235a1938fbd779b. No mesh/weight/animation edits, current web hand/garment/IK ownership untouched.

## Findings
In bind pose, each side has 486 hand vertices identified by nonzero wrist/finger influences, 91 cloth vertices in selected local box (signed x>.23m, .74<y<.98m). Hand outer extent |x| .374656796m; cloth .446170002m, difference 71.5132mm. This compares local horizontal bounds, not collision or signed distance. Eight cloth vertices per side extend >20mm beyond outer hand bound, touching 20 indexed triangles per side. Outer L tip vertex1640, R372, positions ±.446170002,.909021020,.099656001; weights same-side elbow .506 and core .494. Other tips L2669/2670/2671, R2519/2520/2521. These protrusions exist in source geometry before motion. Not all protrusions necessarily defects, but explains material of conspicuous spikes around wrists in previous raster; verify with actual owner art. Do not attribute the silhouette to fingers alone or reweight globally.
Actual embedded Grip clip, 97 samples incl endpoints over 1.6s (~60Hz), 1832 hand-influenced skin faces, 177704 area ratios. Min .3618168 (face1972, vertices1109/1124/1110, t=.8s); max1.4619422; zero <.15 or >3. Does not certify contact, collision, joint anatomy, self-intersection or visual grip. Previous hand spikes diagnosis corrected: no severe area distortion under these thresholds in this sampled clip; static cloth silhouette distinct. 
## Evidence
fafac38f4eabd5f4507c198e906f792134361122: data/art-manifest/hero-narrative-cuff-diagnostic.test.mjs; actual extracted module functions run in V8; Node CLI not run.
1904eb0e5c57be691385c1b36c49187c550e15fd: docs/art/HERO-NARRATIVE-CUFF-LOCAL.svg, exact bind local triangle projections (1084 selected triangles), skin only/front, combined/front and 60deg, common scale, material highlights; not shaded GPU render, no clipping validation of this local selection. 
```
node data/art-manifest/hero-narrative-cuff-diagnostic.test.mjs /tmp/hero-perf-input.gltf
```
## Owner next / suggestions
- fafac38f: distinguish bind shape from pose deformation; validate cuff silhouette and active hand geometry independently; do not change finger motion just to hide cloth.
- 1904eb0e: use local matched projections and exact vertex IDs to isolate old pilot tips; then compare actual current rendered cuffs.
- This report: route to existing portable asset owner via LEAD/#874; #935 already has separate reconstructed cuffs, do not assume old pilot finding persists there. Need complete head+body+new clothing and PERF-17 actual matched animation playback. No new visual proof on latest web model, no native/Apple/browser/CLI run, merge or deploy.
