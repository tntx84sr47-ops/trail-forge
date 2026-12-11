# FAUNA-02F — species-specific visual reaction layer
Base E 4fb405cf8cc41abdd83563dab84ee74fd3b374a4, PR #886. Additive ART-only files; no previous fauna source edits, no main/runtime/shared/QA/AI changes.
 
## Contract and implementation
- Host supplies normalized threat, sound, nearby, interest, rain, wind, signed bearing (radians), and semantic intent calm/forage/inspect/alert/retreat/travel. No target selection, pathfinding, damage, detection, navigation, weather simulation, sound playback or behavior decisions in this layer. Suggested base clip is advisory only. Host retains base pose, phase, speed, world movement and targets.
- Species-specific exponentially smoothed alarm, curiosity, wetness, wind and attention. Directional head/neck yaw, pitch, independent ear angles and tail response. Three raccoon tail joints supported; root/spine/legs/digits untouched. Overlay is reduced on movement and foraging. Quaternion reference skin evaluator supports local rotation order xyzw and +Y up, +Z forward; legacy pitch-only skin untouched. No IK or physics state writes.
- Wetness output is a material hint: linear base color multiplier 1..0.78 (boar 1..0.84), roughness multiplier 1..0.70, normal strength multiplier 1..0.82. No actual wet shader, droplets, water reflection, texture writes or strand simulation. Wind only drives bounded ear/tail motions. Strength=0 disables skeletal overlay, not wet material hints.
- Deterministic event replay, exact integration across event boundaries, non-looping local quaternion/material review tracks. Six 12s/30fps JSON review tracks (361 frames per species/LOD) with explicit host intent and advisory clips. These are not imported glTF animations or a production Godot hook. The fixture intentionally holds idle base even while intent changes, to isolate reactions. Actual movement/retreat requires authoritative host selection. No automatic base gait crossfade for boar/raccoon; existing deer transition planner is separately regression-tested.
 
| Species | Alarm after 0.3s full threat | 1s after threat removed | Wetness after 30s rain | After 78s drying |
|---|---:|---:|---:|---:|
| Deer | 88.3% | 30.8% | 81.1% | 32.4% |
| Boar | 74.4% | 34.5% | 71.3% | 33.9% |
| Raccoon | 81.1% | 20.2% | 86.5% | 29.3% |
These are authored presentation parameters, not measured animal physiology. Directional attention is bounded yaw, not full gaze tracking. No live host events connected.
 
## Executed evidence
Exact fetched source via V8 adapters:
- Reaction audit 542,201 assertions, 12,768 flat poses (all 19 species base cycles, both LODs, 7 input states, 48 phase probes), 3,192 crossing frames. Neutral quaternion vs legacy pitch skin parity max 4.44e-16 m; max foot pivot drift 3.33e-16 m. State smoothing partition error (15/30/60/120 Hz and event replay) <=1e-14; track quaternion norm error <=2.23e-16.
- Terrain audit 53,064 assertions, 10,104 additional poses, 2,544 crossing frames; synthetic positive/negative slopes (deer/boar 12%, raccoon 8%), rolling surfaces, deer four transition directions. Max foot pivot drift 3.52e-16 m; max analytic vertex penetration 4.61e-16 m.
- Combined 595,265 assertions, 22,872 poses, 5,736 sampled crossing frames; zero detected strict body self-crossings. Boar seated tusks excluded from body crossing checks as in D. Strict detector excludes adjacent, coplanar and tangential cases; no continuous collision guarantee. No native renderer, actual material/lighting verification, actual player-triggered reactions, Godot import, CLI filesystem run, external validator, full suite, real device FPS or dynamic balance tested.
 
[Source comparison](FAUNA-02F-REACTION-COMPARISON.svg): actual source meshes and quaternion skin, same idle phase/camera within species, base/alert/rain comparison. Pigment sampled per triangle, rain darkening only, not a native PBR screenshot.
 
## Reproduce
`node data/art-manifest/fauna02-reaction-audit.mjs`
`node data/art-manifest/fauna02-reaction-terrain-audit.mjs`
`node data/art-manifest/fauna02-reaction-cli.mjs /tmp/tf-fauna02f 17`
 
## FAUNA-02 acceptance
A–F first implementation packages exist in #886; NOT final release-ready or visually accepted. Preserve pinned #870 baseline and A–E exact versions. Main, WORLD, COMBAT, WD-4 and QA authority remain unchanged. No merge or deployment. LEAD must review/rebase and incorporate suggestions into canonical registry. Independent external validation and native Gold Scene/device review through existing ASSET-QA #874, M3.8 and WD-4; do not duplicate claims.
 
## HANDOFF intake
2026-12-09 | ART FAUNA-02F | Suggestions: (1) P0 independent native review of all three animal asset bundles, actual frame capture and texture residency within existing QA scope; (2) P1 ART FAUNA-03 production anatomical UV unwrap, mip-safe atlas and shared palette, far LOD plus culling/instancing budget; (3) P1 ART optical eyes/blink, anatomically accurate juvenile and antler variants, true raccoon fingers, boar sprint and dynamic multi-axis movement; (4) P1 WORLD/LEAD review narrow read-only host signal and quaternion/material seam, no behavior authority transfer, only after gate; (5) LEAD append intake once and preserve original #870/#886 evidence. No runtime changes.
