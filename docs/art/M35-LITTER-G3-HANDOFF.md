# M35 G3A — global identity and elapsed-time LOD scheduling

G2 actual diagnostic capture completed: [run 48442580946](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48442580946), artifact [16351578015](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48442580946/artifacts/16351578015), 1,237,248-byte ZIP, two 1200x720 frames, Mesa llvmpipe. Not visually inspected here, no Apple/Metal or gameplay claim.

G3A source: m35-litter-world-scheduler.mjs. Stable ID world:chunkX:chunkZ:sourceSlot; source slot must be immutable and chunk ownership unique. Reject duplicate IDs, invalid costs and reversed clock. Caller provides chunk distance and world transform. Nearest whole-chunk admission at coarse floor, then global screen-error target. Existing admitted objects retain their ID, LOD and last-change time. New objects start coarse. Time-based token bucket 20 voluntary changes/s, burst 4, per-object hold 200ms; emergency budget or offscreen downgrades bypass voluntary limits. Structural chunk admission/removal is NOT throttled. No runtime integration.

## Executed JS scenario
Three adjacent synthetic patches of 160 anchors each, actual published source costs and calibration, six-second moving camera, cap 6000→3000→6000, one chunk unloaded at 4s. 1,091,832 direct JS assertions (not unique tests), reversed input order exact output equality at every step.
| Update frequency | Steps | Voluntary | Forced | Peak triangles |
|---|---:|---:|---:|---:|
|30Hz|181|112|59|6000|
|60Hz|361|111|62|6000|
|120Hz|721|111|63|6000|
All rates 800 structural admissions / 480 removals including initial 480, 320 final. This is simulated update cadence, not measured FPS. Different sampled decisions are allowed; no claim of identical trajectories. Evidence M35-LITTER-G3-SCHEDULER.json.

## Native consumer
Trace exporter generates 181-step 30Hz fixture with 480 global IDs, actual source mesh catalog, synthetic transforms and expected triangle totals. Godot replay verifies retained MeshInstance3D identity and transform, actual imported mesh/index counts, swap totals, spawn/remove counts and global cap. It replays offline decisions, not a native planner port. CI run [48447433740](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/48447433740) confirmed replay step SUCCESS from actual job log 148814754019: 269311 checks, 0 failures, 181 steps, 480 IDs, 32 source meshes, peak 6000 triangles, 171 mesh swaps, 800 admissions, 480 removals, 320 final. Node job 148814753443 passed 15/15 tests. See M35-LITTER-G3-GODOT-REPLAY.json. The renderer capture upload was still completing when the replay result was read.

## Open issues
P0 WORLD authoritative masks and collision query still absent. P1 chunk admission currently greedy, can churn at distance ties; next add admission hysteresis, bounded spawn/removal queue and stable ownership across streaming boundaries. P1 native real-time planner and actual terrain fit, recomputed contact field, anti-pop transition technique and crossfade overlap budget; hard mesh swaps currently only. P1 profile actual Apple hardware, no FPS claim. Original 93-file manifest covers older package only; G3 source pinned by Git history, expand manifest after review. LEAD reconcile central registry; independent QA #874 unchanged. Draft #956 only, no merge/deployment.
