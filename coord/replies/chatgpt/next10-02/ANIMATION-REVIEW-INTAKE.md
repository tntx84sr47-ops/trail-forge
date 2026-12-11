# NG06 current-main animation review intake

Base: a34c5461ad03992463c057b7cd5e502d228c12ec. Grounding da4f7d6c72524259917da9e6ca723b6b35ea62cc; Poser 27ec97592951d284f80b3da1a0e2b39d169bd6c8; locomotion 95a8fff50ad46d5d372f805d24d0f30ac4e8dc28. The four basic contact fixes are already in main; never reapply their earlier combined patch.

One replacement review patch, not a stack: animation-review-exclusive.patch. Mutually exclusive query parameter animreview: off/default, sole1 (pitch), sole2 (normal), travel (lateral acceleration), pivot1 (position), pivot2 (position + bounded heading), support (body bias). Previous standalone flags do not activate this package. Do not claim the modes work together simultaneously. Shared pre-FK release, preserves current cinematic hooks. Travel action filtering still needs actual Poser review; slope and contact/shift pilots have action gate. No main write.

## Reproduce
Use an isolated checkout at the pinned base; keep review files outside it. With installed client dependencies (Three r187), Node >=22.16, run `node /path/to/animation-review-three-replay.mjs /path/to/base-checkout`. Patch and replay script must remain together. Replay reads pinned source and applies candidate in memory; do not apply patch to this checkout before replay. Planned 8,100 baseline/default comparisons and 48,600 mode frames; these are intended counts, not completed. Synthetic Group hierarchy only; no production hero meshes or actual Poser.
Then in a separate clean review worktree run `git apply --check /path/to/animation-review-exclusive.patch`, apply, run `npm --prefix client exec -- tsc --noEmit` from appropriate client directory (or `cd client && npx tsc --noEmit`), and client build. No new deployment or workflow.

## Acceptance matrix
Record same scene/camera/rig/seed/frequency: default, each mode individually; adult male/female, toddler/child, stiff-left exclusion; flat/slope/stairs/edge; straight walk, strafe, run corners, idle 45/90/180, rapid reversal, stop/restart, carry/freeFeet, action/cinematic, LOD return. Record both feet position and actual mesh sole penetration, pelvis and root delta, ankle/knee/hip angles, frame CPU/GPU and memory; compare real footage, not only metrics. HOLD pivot2 extreme rotation, support post-pelvis reach, slope discontinuity, travel action gating. No visual acceptance yet.
