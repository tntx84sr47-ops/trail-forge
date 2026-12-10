# REAL-1 P0 — existing celestial direction mismatch (M37)
Base inspected f0f8747f5db5e031d4cf63a6b3873efca1b7cebc. sky.ts f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf; terrain.ts 87d5f791a9deac39624923a4d8f2c0a3cb6dd9e8. No open issue matching moon/glint found during search; M37 lighting source triage only. Existing draft #1028 remains one-hunk translation fix, unchanged and unmerged; do not stack this hunk into it without LEAD approval.
 
## HOOKS (LEAD only; separate candidate, not applied)
In client/src/render/sky.ts the visible celestial disc is calculated from the already interpolated sun/moon position relative to cameraPos, but the shared sunDir uniform is still set to the unmodified daytime orbit vector. terrain.ts explicitly uses this shared direction for the sun/moon glint. Thus at night the glint and sky directional glow can point far away from the visible disc. Actual rendered appearance is not established.
```diff
-      (skyMat.uniforms.sunDir.value as THREE.Vector3).set(sx, Math.max(8, sy), sz).normalize();
+      (skyMat.uniforms.sunDir.value as THREE.Vector3).copy(celestial).sub(cameraPos).normalize();
```
Use existing vector; no new allocation, material, sampler, light, pass or water implementation. This makes the direction consistent with the existing visible disc, not a new lunar orbit model. It changes the direction of all existing directional glow/band/glint consumers, including twilight; daytime vertical mismatch also changes. Night glint brightness and artistic intent require actual review; do not claim new water fidelity or FPS gain. If a visual regression occurs, retain original.
 
## Actual numerical source replay
Executed in V8 with exact extracted sky.ts update statements from const angle through celestial positioning (before const sunset), and exact original uniform assignment; only stripped TypeScript assertion and substituted minimal Vector3 arithmetic mock. Existing smoothstep formula reproduced exactly. Tested three Golden Scene exported representative centers [8.3205,10.74,-5.547], [242.58,5,-42.0999], [299.6594,5.68,-94.8337] at every minute of a 24-hour day: 4,320 samples. Every candidate direction matches visible disc within 1e-10 degrees and theoretical aligned glint term within 1e-10 of 1.15. Maximum original mismatch 168.4437501019189 degrees. Representative camp results:
| Hour | Old angle (deg) | New angle (deg) | Old theoretical aligned glint term | New |
|---|---:|---:|---:|---:|
| 00 | 75.631712 | 0 | 9.224e-26 | 1.15 |
| 03 | 130.087032 | 0 | 0 | 1.15 |
| 06 | 168.222208 | 0 | 0 | 1.15 |
| 09 | 2.521782 | 0 | .836288 | 1.15 |
| 12 | .416155 | 0 | 1.139868 | 1.15 |
| 15 | 2.518480 | 0 | .836970 | 1.15 |
| 18 | 168.443500 | 0 | 0 | 1.15 |
| 21 | 131.428932 | 0 | 0 | 1.15 |
Glint term is exactly pow(max(dot(r,normalize(sunDir)),0),380)+.15*pow(max(dot(r,normalize(sunDir)),0),40), evaluated only for r equal to normalized visible disc direction. Not actual water color, reflected ray distribution, Fresnel, wave, exposure, texture, shader or frame performance measurement. V8 replay not Node CLI, real Three, full client, WebGL, Apple or Godot. Do not claim 4320 actual rendered frames.
 
## Integration / current device intake
PR #1028 still DRAFT, unmerged, head 38d2e6874cbf3b19b9f79e61086a775785e1852a. Main advanced one commit from 8e2205b to f0f8747 (docs/perf and coord/suggestions only, six files, sky unchanged). Existing one-hunk PR remains applicable; no force push/rebase/merge or second PR in this cycle. Native P0-2 BLOCKED, original runner 17d8477 and WORLD c58a694 unchanged. Actual owner iPhone valid report in docs/perf/DEVICE-2026-12.md blob 2bb30972067c3c19c075a449ab0ff3d174a59fbe: build ae1285e, High px1.2, camp/forest/village 44/40/45 mean FPS, p95 28/31/27 ms, worst 5909/541/269 ms. This build predates both sky candidates; no evidence of sky-caused stalls or performance change. PERF/LEAD own existing benchmark warmup/governor/invalid flag; do not duplicate. Avoid demanding more owner test runs without pinned private build.
 
Suggestions: P0 LEAD review #1028 first and decide this independent one-line celestial alignment separately; capture actual same-time sunrise, daylight, dusk and moonlit water with unchanged camera/quality, ensure no excess nighttime band/glint, verify full build. Keep old uniform if artistic review rejects. Better use existing visible-disc direction; simpler no duplicate sky/water path; faster include only reviewed selective hunks in approved private build. P1/P2 stay PARKED. No actual main, CI, deploy or runtime edits this cycle.

## Selective integration delivery — draft #1029
Base f0f8747f5db5e031d4cf63a6b3873efca1b7cebc, review/m37-p0-celestial-direction-20261209 head 36161633ef10174827858c51448e85a9fc570063, sky.ts blob 131d2da569cc2c2fe517a630334a2df3b1db3b17. Exact Git compare and full fetched source confirm one independent commit, one file, +1/-1, no other changes. Draft PR https://github.com/tntx84sr47-ops/trail-forge/pull/1029 open, unmerged. Existing #1028 remains independent and unchanged. Both are single declared review-only hooks, LEAD review required.
Source follow-up: terrain.ts binds shared sky uniform objects by reference (uniforms[k] = skyU[k] ?? fallback[k]), uses same sunDir in glint and scales additive term by (0.2+0.8*uDay)*calm*1.4. Existing main sets uDay to clamp(sin((timeOfDay-.25)*2*pi)*1.6+.15,0,1). Actual V8 evaluation of scalar formula at eight representative hours gives theoretical aligned peak scalar .322 at deep night, .5152 at 06/18, 1.61 full day (before color and calm). This confirms existing amplitude control remains unchanged, not actual brightness or assurance of visual quality. No new render, full build, Three, WebGL, device or native tests this cycle; prior 4320 source replay remains evidence. 
LEAD review both independent commits, privately build and compare dawn/noon/dusk/night before deciding adoption, preserve freeze; no additional diagnostic expansion absent corrected runtime evidence. No main/CI/merge/deploy edits or dispatch. Native P0-2 still BLOCKED, P1/P2 PARKED. Better: use existing shared uniform; simpler: one changed line; faster: single selective commit for review.
