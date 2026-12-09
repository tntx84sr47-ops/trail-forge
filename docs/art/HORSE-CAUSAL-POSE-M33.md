# M3.3 — causal pose candidate search (NOT PROMOTED)

Experimental presentation-only selector uses current frame, prior accepted pose and estimated local root velocity. Keeps existing bounded IK, adds root preference candidates and optionally transfers previous correction vectors relative to nominal contacts only on unlocked legs. Candidate guard: nominal correction <=.2m, no new clearance below min(previous clearance,.025m); preserves fully locked targets. No future frames used; not a physical mass/inertia model. Baseline is current causal cadence plus existing framewise recovery, same speed commands and terrain. Run `node data/art-manifest/horse-causal-pose-audit.mjs` (CLI not separately run). Exact source functions evaluated in JS isolate on actual near/mid glTF.

Eight interrupted-command/slope fixtures at 30/60/120Hz and irregular interleaved steps; 7232 selected samples per LOD, 14464 across both, no rejects; locked residual <=1.178e-15m at 120Hz, root LOD delta zero. Contact ID/anchor partition invariance retained, but history-dependent root pose differs across time partitions by up to .152352m. Irregular acceleration uses adjacent velocity difference divided by mean adjacent sample interval; this is a sampled local-root metric, not physical acceleration.

| Rate | Peak before (m) | Peak after (m) | Sum squared steps before (m²) | After | Fixtures with peak regression |
|---|---:|---:|---:|---:|---:|
|30|.229810762|.237898140|2.951542699|.937787642|1|
|60|.222988137|.240345392|2.686164699|.918239174|3|
|120|.233128095|.235336185|2.304675610|.833921865|2|
|jitter|.234257568|.231429873|1.892706534|.747186289|1|

120Hz peak local sampled acceleration 6612.224->3438.086m/s². At schedule 0 +18% slope, peak .233128->.166035m, but schedule 1 +18% slope regresses .232166->.235336m. At 60Hz worst acceleration 1603.611->1650.556m/s². Thus not a pass despite lower aggregate squared displacement. First root-only trial also failed peak nonregression; previous correction transfer improves some cases but does not fix all. No native render, physics, whole-mesh clearance, Apple device timing or performance evidence. No modification to active #826/main.

## Suggestions and next gates
P0 ART: replace per-render-frame greedy preference with bounded fixed simulation tick and feasible transition selection; verify interpolate/re-solve contacts at rendering times, never clamp after IK. Keep baseline for now; investigate worst uphill joint-limited alternatives and multihorizon bounds. P0 QA: evaluate per-fixture peaks, independent rate paths and irregular acceleration, not just aggregate energy; test nonplanar and turning motion and actual skin/rider. P0 WORLD/LEAD: coordinate predictive terrain owner, confirm native matched captures and Apple profiling before promotion. P1 optimize candidate budget, characterize deterministic worst-case cost. Isolated branch only.
