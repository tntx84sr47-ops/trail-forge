# GRAPHICS-2 — measured budget ladder (owner requested reassessment)

Base main: 8fbb6042818c9ef1e6be18c6135d8195eb494d44. T30 candidate: 9d122ea14c7005f95c78f352cc797c3e281bf6df. PROPOSAL / experiment only; keep production defaults, canonical PR queue #15 → #18 → #17, and 2×2 km world. Supersedes the assumption that the existing 300k Medium triangle goal is a device ceiling; does not supersede the existing live quality schema. No new PR or workflow.

## Evidence and interpretation

Current direction JSON has 160k/300k/550k visible-triangle targets and 120/145/180 draw-call targets. T30 browser artifact (SwiftShader) reported camp 722,938 / 766,138 triangles and 60/61 calls. Lab did not enable existing GLB impostors; see staged T30-LOD-MEASUREMENT.patch. No physical phone measurement exists. Actual geometry counts from nine GLB headers: Pine 1911, Birch 1704, Rock 70, Plant 218, Bush1 364, Palm1 1772, Palm3 1496, CommonTree1 2888, Bush2 266. Existing impostors cost 4 triangles per instance. Medium world-v2 terrain: 240×240×2=115,200; 28k grass blades at 4 triangles = up to 112k. Measure actual renderer submissions separately from scene census; renderer.info may omit shadow/post passes with autoReset. Use explicit reset once per complete frame, record main scene and total separately, and avoid changing render order to obtain numbers.

Apple claims up to 40% better sustained performance for A19 Pro + vapor chamber vs predecessor; not a WebGL benchmark. Facepunch's Rust updates emphasize GPU-driven terrain, culling and draw-call reductions, not a universal triangle count. No verified equivalent Rust/ArcheAge scene triangle budget or iPhone WebGL ceiling. Target visual parity by reference scenes, not raw polygon count. Sources:
- https://www.apple.com/newsroom/2025/09/apple-unveils-iphone-17-pro-and-iphone-17-pro-max/
- https://rust.facepunch.com/news/spring-clean/
- https://rust.facepunch.com/news/the-performance-update
- https://threejs.org/docs/pages/WebGLRenderer

## Experimental primary-pass triangle ladder (not limits or guarantees)
| Tier | Existing | Experiment ceiling | Primary calls initial guard | DPR initial |
|---|---:|---:|---:|---:|
| Low | 160k | 250k | 120 | 1.0 |
| Medium | 300k | 750k | 145 | 1.2–1.35 |
| High | 550k | 1.5M | 180 | 1.35–1.7 |
| Ultra lab only | — | 2.5M | 220 | 1.35–2.0 |

Keep production DrawGovernor's current call semantics and thresholds until verified. The proposal for Ultra is a lab tier, not a new live Q enum. The actual ladder is 300k / 500k / 750k / 1M / 1.5M / 2M / 2.5M at fixed DPR 1.35; increase geometry with useful authored meshes, not repeated invisible dummy geometry. Record actual achieved counts rather than labeling them as target. Only after finding a stable geometry tier, sweep DPR, vegetation overdraw, shadows and post separately. Medium 60fps required; High 60fps only if measured; optional 30fps quality mode may be offered separately if approved. Keep old fallback.

### Suggested per-category envelope (thousands, illustrative not additive to shadow/post passes)
| Category | Medium | High | Ultra lab |
|---|---:|---:|---:|
| Terrain | 115 | 180 | 250 |
| Grass/cover | 150 | 300 | 450 |
| Trees/shrubs | 175 | 350 | 650 |
| Architecture | 125 | 260 | 450 |
| Characters/creatures | 110 | 260 | 450 |
| Water/props/FX | 75 | 150 | 250 |
| Total | 750 | 1500 | 2500 |

Hero close-up proposal 25–40k Medium, 45–65k High; lead NPC 15–25k Medium, 25–45k High; ordinary crowd and distant creatures via LOD. Scene envelope overrides model cap in crowds. Preserve silhouettes, animation, PBR surfaces, contact shadows, water edges and vegetation at human eye level first. Allocate distant geography to HLOD/impostors, not hero detail. Textures: continue provisional resident 96/160/240 MiB; increase only after memory evidence and context-loss tests.

## Timing and pixel cost
60 Hz frame interval 16.667ms. CPU and GPU pipelines overlap: target GPU <=12–13ms if measurable, CPU update+submission <=8–10ms, and enough headroom for OS/compositor. Do not add the two as if sequential. On iPhone actual measured gate: average >=58 fps on 60Hz target, p95 <=20ms, p99 <=33.4ms, no repeated >50ms stalls, no crash/context loss. Report refresh rate, actual canvas width/height, renderer/browser, build SHA, quality, scene seed, DPR, ambient conditions, thermal/battery conditions. If browser GPU timer query unavailable, report unavailable, do not substitute JS submission duration. 956×440 CSS pixels; pixel counts approximate after rounding:
- DPR 1: 420,640 pixels, 1.00× DPR1
- DPR 1.2: 605,616 pixels, 1.44× DPR1
- DPR 1.35: 766,854 pixels, 1.82× DPR1
- DPR 1.5: 946,440 pixels, 2.25× DPR1
- DPR 1.7: 1,215,500 pixels, 2.89× DPR1
- DPR 2: 1,682,560 pixels, 4.00× DPR1
- DPR 3: 3,785,760 pixels, 9.00× DPR1

## Matched experiment and gate
1. Finish pinned T30 visual QA; apply LOD/measurement and ground-cover fixes with independent A/B switches. Verify shader errors, counts and same camera. No production changes to run this test.
2. Use real game scenes, fixed seed 42, repeat camp, dense forest, lake/coast, village with populated NPCs, boss arena at night/rain, and moving traversal through chunks; 956×440 CSS portrait-landscape target as existing QA. Use visual references of lighting/materials/density, not cloned game assets.
3. Fixed DPR 1.35 and identical shadows/materials while measuring geometry ladder; record primary and total triangles/calls, CPU frame stats, GPU timer where supported, textures/buffers estimates, 180+ samples per case after warm-up, 3 repeats. Separate screenshot readiness (>=3 frames) from performance readiness.
4. On the highest promising tier, sweep DPR 1/1.2/1.35/1.5/1.7; then shadow map/caster budget and alpha-tested cover; then optional high post. Capture before/after with same scene and camera.
5. Run a 15–20 minute actual iPhone traversal/settlement/combat loop with touch and audio enabled, no forced cool-down mid-run; record first/last windows and device issues. Repeat on lower device if supported. SwiftShader may validate render correctness but cannot certify FPS.
6. Select highest tier meeting visual and sustained timing gates across worst scenes. If failing, first lower distant detail/overdraw/shadow work or DPR rather than degrade close-up art. Auto Quality hysteresis remains. Do not add Ultra to production until approved. If none meet visual and performance gates, Lead can test matched WebGPU/Babylon per ENGINE-1, not parallel rewrites.

Tests: exact category sums and pixel ladder arithmetic executed; nine source GLB header counts verified in prior turn. No physical phone FPS, GPU timer results, render captures or new full CI in this report. No claim that any tier achieves Rust/ArcheAge visual quality.

Suggestions: Claude/Grok use this protocol after current queue; art team can design higher LOD0 assets immediately while retaining fallback LODs; keep budget experimental until device evidence.