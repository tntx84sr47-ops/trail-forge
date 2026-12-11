# FAUNA-03F — spatial locomotion candidate
Owner claim #942; base E e02fca60b89704e05435ccb182dd8ca644a96734; PR #886. Additive F modules and documentation only; previous pins unchanged. No gameplay, AI, physics, WORLD/COMBAT, main, CI or deployment edits.

## Implementation
- Unified moving gait profiles and stand, smooth stride/period/duty/phase interpolation over three cycles (span configurable 2–8; only 3 tested here). Exact analytic integration of distance and time. Circular world trajectory (curvature 0 or ±.25/m audited; larger accepted input not validated). Fixed world-space stance anchors from contact events and smooth swing arc; world heading and travel remain a visual study, not authoritative simulation.
- True 3D quaternion hip/knee/foot solve with a projected knee pole, bounded body pitch and roll, independent chest/pelvis yaw, sole height derived from actual weighted support vertices, foot pitch/roll. Head/tail/ear movement remains modest. Not a physical balance solver or collision controller. No stair/obstacle, jumping, steep slopes, lateral stepping or dynamic turn-rate command integration.
- New authored sprint profile: deer 2.346→2.870 m/s, boar 1.591→2.026 m/s, raccoon .700→.914 m/s (adult base prior fastest vs new). These are author-selected visual rates, NOT realistic measured animal maximum speeds. Six moving transitions plus start/stop and steady sprint: stand→walk→trot→gallop/run→sprint→gallop/run→trot→walk→stand, and sprint→sprint. Four-cycle review windows with half-cycle lead/trail. No abrupt host re-targeting or interruptible state machine.
- Existing five digit joints per front paw of raccoon now individually extend and splay during swing (~.170 rad max combined), neutral during stance. Existing paw anatomy unchanged; no new sculpted finger geometry, grasping or tactile physics. 
- Optional reusable rig cache precomputes limb lengths and sole offsets; removes 1,840–2,480 full vertex candidate scans per repeated base pose solve, while still sampling 100–228 selected sole vertices. Age male antler mesh up to 2,888 scans removed. 288 exact cached vs uncached result comparisons passed. Not a measured CPU timing or FPS improvement.
- Six portable base near/mid vertex-pigment glTF review documents with nine nonlooping sequences each, 60 fps quaternion channels and parent world trajectory transform. No production textures, no age glTF export in F (18 age profiles evaluated analytically), no live runtime import. World path is demo animation only. Preserve prior production candidates.

## Executed source and decoded tests
Exact source fetched and evaluated via V8 adapter:
| Species | Analytic assertions | Poses | Strict crossing frames |
|---|---:|---:|---:|
| Deer | 362052 | 10584 | 1512 |
| Boar | 362892 | 10584 | 1512 |
| Raccoon | 594648 | 10584 | 1512 |
Total 1,319,592 assertions, 31,752 analytic poses, 4,536 strict per-component crossing frames (24 base/age/tier combinations, nine sequences, straight flat and ±.25/m curved synthetic height .025x+.035z+.005sin(4z), 49 samples each). Zero detected strict crossings, unreachable contacts or significant ground penetration; max sampled FK error 1.45e-15 m, penetration 6.25e-16 m, fixed stance anchor drift zero, quaternion norm error 1.34e-15. Excludes adjacent, tangential, coplanar and intended cross-component seating intersections; no continuous guarantee. 
Separate six-document decoded glTF audit: 229,718 assertions, 3,264 interpolated midpoint poses and 802 strict per-component crossing frames, zero detected crossings. Flat curved review only. 
| Species | Max sampled world hoof deviation | Max vertex deviation | Max penetration | Max trajectory error |
|---|---:|---:|---:|---:|
| Deer | 9.067 mm | 9.168 mm | .780 mm | .0711 mm |
| Boar | 8.769 mm | 12.940 mm | 1.528 mm | .0363 mm |
| Raccoon | 2.297 mm | 7.012 mm | .592 mm | .0118 mm |
Combined primary audits 1,549,310 assertions, 35,016 poses, 5,338 sampled crossing frames. Source solution exact only within numerical tolerance; baked animation interpolation is not exact foot lock. All six exported base documents generated in memory; near/mid byte counts deer 633216/626304, boar 533356/529612, raccoon 736724/729812 (binary stream). External validator, native import, actual motion appearance, Node CLI/filesystem and real device frame time not executed. 

## Matched source diagnostic
Same curved root trajectory and trot rate, 385 samples per species, contiguous stance displacement from actual skinned foot pivot. Legacy local gait rotated with path heading vs new spatial solve: deer 40.986 mm → numerical epsilon; boar 32.775 mm → epsilon; raccoon 6.701 mm → epsilon. These are diagnostic max displacements in sampled flat turn, not observed in-game bugs or measured hardware. 
- [Actual contact paths](FAUNA-03F-CONTACT-COMPARISON.svg)
- [Source skinned pose comparison](FAUNA-03F-POSTURE-COMPARISON.svg)
Both software diagnostics, not PBR/game screenshots; actual artistic acceptance pending.

## Reproduce
`node data/art-manifest/fauna03-motion-audit.mjs deer` (repeat boar/raccoon)
`node data/art-manifest/fauna03-motion-export-audit.mjs`
`node data/art-manifest/fauna03-motion-cli.mjs /tmp/tf-fauna03f`
 
## HANDOFF intake
2026-12-09 | ART FAUNA-03F | Suggestions: (1) P0 independent ASSET-QA #874 delta after original pinned scope, validate native glTF quaternion/world node and actual pose/contact/device budget; (2) P1 further sculpt raccoon digits, test steep terrain/obstacles, actual physiology/realistic speed and responsive short transitions; (3) P1 host read-only pose/trajectory adapter after LEAD review, never transfer movement authority; (4) FAUNA-04A next reserved package, check current canonical creature roster/owners before selecting new species; (5) LEAD append intake once, preserve all existing QA pins. No runtime or deployment. FAUNA-03A–F first candidates delivered, not release-ready.
