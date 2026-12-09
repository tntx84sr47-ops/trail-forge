# M3.3 — causal cadence and contact anchors (isolated reference)

`horse-causal-cadence.mjs` takes current speed command only, bounded to .85–1.15 reference factor, with first-order response tau .18s. Analytic exponential integral updates distance and unwrapped clip phase; cadence = 1 + gain*(speed factor - 1). Crossings are solved within the current step, contact events carry epoch/leg/cycle ID and frozen world anchor; no future commands required. The existing contact module is fed clip-phase seconds (acquire/release are phase-domain windows), and the terrain anchor callback is sampled at crossing. Initial active events assume constant-speed prehistory. This is a bounded gallop reference, not native gameplay; stop/reverse/gait switches, actual terrain queries, teleport/epoch reinitialization and commands within a step must be handled by caller. Commands in audit are split at exact command times.

## Executed evidence
`node data/art-manifest/horse-causal-cadence-audit.mjs` (CLI not separately run). Exact source functions executed in JS isolate with actual near/mid glTF. Two interrupted six-command schedules, four slopes (-18/-6/+6/+18%), gain 0 and 2/3, two LODs, 30/60/120Hz and jitter (481 samples over 2 seconds, interleaving variable substeps with 120Hz checkpoints). 16 fixture/gain combinations x 2 x (61+121+241+481) = 28,928 samples. Initial audit omitted ground input needed by existing swing recovery; that invalid integration caused many joint rejects. Corrected in 1b00491 and reran both arms with identical ground data; only corrected results below count.

| Per LOD | Fixed cadence rejects | Adaptive rejects |
|---|---:|---:|
| 30Hz | 8 | 0 |
| 60Hz | 18 | 0 |
| 120Hz | 33 | 0 |
| Jitter | 62 | 0 |
| Total | 121 | 0 |

Adaptive 14,464/14,464 accepted across both LODs. Each schedule executes 16 crossings per run (initial contacts excluded); every event ID/anchor agrees at shared timestamps within roundoff; same event anchor drift exactly 0, max cross-partition anchor difference 2.169e-14m, phase difference 2.665e-15 clip seconds, shared-time solved root difference 2.776e-14m, root LOD delta 0, adaptive locked target residual <=1.178e-15m at 120Hz. Existing joint limits preserved. No independent runtime timing/device measurements. Raw adjacent local root peak on +18% slope remains .233128m at 120Hz, and some raw peaks increase relative to fixed cadence (which has rejected frames). Thus coverage is not a smoothness acceptance; no claim of eliminating jerk. Causal clock is separate from earlier offline lookahead optimizer.

## Next gates
P0 ART: implement bounded causal pose correction with continuity and clearance; compare actual 30/60/120Hz irregular native sequences and rapid commands. Add gait transitions, stops/reverse, epoch reset and nonplanar/turning trajectory support with WORLD owner. P0 QA: assert per-event release and attachment continuity, inspect whole mesh, rider and hoof collisions. P0 WORLD/LEAD: actual Godot/Metal import and device timing before any merge. P1 reduce event callback and candidate cost; no production promotion. Isolated branch only.
