# M3.3 — continuous cadence through acceleration and braking (offline reference)

Known analytic speed ramp .85 to 1.15 and reverse over 1s, followed by 1s at target speed, slopes -18/-6/+6/+18%. Integrate quintic speed profile for world distance and cadence phase; invert phase to determine touchdown/liftoff times, cache world sole anchor by leg and unwrapped cycle ID. Cadence gain 0, 2/3 or 1 maps speed factor to cadence, preserving continuity. This assumes the entire speed profile is known; not a causal scheduler for unpredictable player input. No contact or joint limit relaxation, no runtime hooks or active #826/main edits.

## Executed variable-rate replay
`node data/art-manifest/horse-variable-cadence-audit.mjs`. Exact function bodies executed in JS isolate on existing near/mid glTF. 24 profile/gain fixtures x 2 LODs x (61+121+241) independently evaluated frame samples = 20,304 samples including rejected baseline cases. For gain 2/3 (eight profile/slope fixtures), 6,768/6,768 accepted across both LODs and rates. At gain 0, per LOD rejected counts 28 at 30Hz, 61 at 60Hz, 131 at 120Hz; gain 2/3 and gain 1 zero rejected at each rate. Shared-time contact ID/anchor and solved root comparisons agree across rates exactly; root LOD delta zero; inverse phase boundary residual <1e-15s and locked target residual <1.1e-15m for gain 2/3. This is independently sampled stateless IK replay, not a stateful variable-dt runtime or physical motion. Raw root peak at gain 2/3 can still reach .246287m, so coverage alone does not guarantee smoothness.

## Combined uphill replay
`node data/art-manifest/horse-variable-cadence-combined.mjs`. First attempt failed on local identifier shadowing; corrected and executed exact source in JS isolate. Two +18% slope profiles, gain 2/3, 241 frames each LOD (964 selected poses total), all accepted; selected adaptive paths pass root/joint/locked target assertions and all compared smoothness gates. Both select weight 8. Max root LOD delta zero and locked residual <=1.003e-15m. Comparisons against existing peak-first planner at same continuous cadence, not against rejected fixed-cadence motion.

| Max metric over two profiles | Peak-first | Adaptive |
|---|---:|---:|
| 30Hz all phase offsets (m) | .223007892 | .177923373 |
| 60Hz all phase offsets (m) | .236148982 | .166346370 |
| 120Hz (m) | .134944384 | .110282156 |
| Sampled local acceleration (m/s²) | 3356.148631 | 1644.367972 |
| Sum squared steps (m²) | .627990573 | .332707052 |

All-phase 30/60Hz metrics here are subsampled offline 120Hz paths, unlike independent IK sampling above. Remaining peak ~13.23m/s exceeds proposed 3m/s target. No Node CLI, native Godot/Metal, real devices, rider/skin collision or visual verification. No promotion.

## Suggestions / next work
P0 ART: causal phase accumulator and event lifecycle for arbitrary interrupted commands; lock anchor and ID on crossing, release according to actual phase rather than predicted future time, define gait changes and epoch reset; test irregular dt, split steps, zero/reverse movement, contact transition continuity and independent runtime. P0 ART/QA: steep uphill residual, turns and nonplanar terrain; test whole mesh, saddle and rider. P0 WORLD/LEAD coordinate existing predictive terrain owner and run native Apple tests before promotion. P1 candidate cost and bounded prediction; avoid duplicate active agent work.
