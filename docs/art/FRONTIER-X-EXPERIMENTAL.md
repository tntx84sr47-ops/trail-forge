# Frontier X — experimental Apple graphics profile (M3.7 extension)
Owner request 2026-12-08. Keep one game, one authoritative world and one portable asset pipeline. The experimental contract is OFF by default. No new build target, no new game rules, no hardware-name allowlist, no assumption about future Apple specs.

## What is implemented
- `data/art/frontier-x-v1.json`: tier candidates, capability requirements, explicit 60 fps interactive / 30 fps cinematic modes, conservative temporary memory and frame gates.
- `client/src/render/gfx/frontier-x-policy.mjs`: pure admission, progression and fail-closed rollback policy. No Godot integration or graphics implementation here.
- `client/src/render/gfx/frontier-x-check.mjs`: 65 passing synthetic assertions, executed on the checked-in source in a V8 isolate with import/IO/assertion adapters. Node CLI and device measurements not run.
- Run from root: `node client/src/render/gfx/frontier-x-check.mjs`.

## Proposed levels (relative to Ultra; all numbers are unmeasured tuning candidates)
| Stage | Directional shadow size | Span | Real local lights | Local shadows | Internal scale |
|---|---:|---:|---:|---:|---:|
| Ultra reference | 2048 | 96 m | 5 | 1 | 1.0 |
| X Light | 4096 | 112 m | 6 | 1 | 1.0 |
| X Depth | 4096 | 128 m | 8 | 2 | 1.0 |
| X Cinema | 4096 | 128 m | 8 | 2 | 1.25 |

X Depth requires proven volumetric fog, SSR and second local shadow support. X Cinema adds supersampling only after explicit 30 fps cinema opt-in. 1.25 scale means 56.25% more internal pixels, before overhead; 4096 vs 2048 means four times the shadow texels, not necessarily four times total frame time. These are limits/requests, not promises of features, speed or quality. A previously validated safe baseline can be lower than Ultra; the adapter MUST restore that exact baseline, not blindly use the Ultra reference row.

## WORLD / LEAD integration contract, after WD-4 and M3.8 only
Use existing benchmark recorder, actual backend and capability probes for the chosen Godot renderer on actual Apple hardware. Metal backend alone is insufficient. Probe implemented feature paths with real shader/resource creation and rendering; verifiedFeatures must describe working engine paths, not just advertised hardware capabilities. No unknown or missing values treated as success.
1. Explicit user opt-in per session; no automatic selection on flagship/future chip names. Native settings UI must explain experimental state and allow one-click return to stable settings. Set the safe baseline before enabling; keep its configuration and ensure resources can be restored/released.
2. Admit only on eligible Apple platforms, Metal, actual acceptance gates, rollback path, nominal thermals and normal memory pressure, 4096 shadow capability and conservative 512 MiB provisional working-set headroom. On unified memory, derive a trustworthy available budget via platform-appropriate telemetry or leave X disabled; never fabricate headroom or treat installed RAM as free graphics memory.
3. Send complete non-overlapping, fresh 30 s windows with monotonic seconds from WD recorder, p95/p99 frame intervals, FPS and long-frame fractions. Need 120 s of sufficient measured headroom before each promotion and 120 s cooldown. Policy p95 margin is 75% of target; p99 margin 85%; FPS >=97% target. Budgets and memory floor must be recalibrated from real hardware.
4. Serious/critical thermal state, critical memory pressure, device loss, render failure, lost eligibility or missing/stale active telemetry require immediate return to saved validated baseline; two consecutive budget-violating windows also trigger rollback. No re-promotion after failure until explicit off/on. On critical errors call the policy immediately, not only when next window arrives. Adapter independently handles GPU allocation failure, frees new resources and remains responsible for real rollback; never equate policy tests to actual resource recovery.
5. Repeat full Golden Scene matched capture on each profile, 2 minute samples then 30/60 minute thermal stability, record all requested/effective features and fallbacks. Compare visually only at identical camera/seed/assets/conditions; compare performance single view. No production menu activation until real device evidence.
6. Future work, separate feature gates: higher-density foliage, advanced GI, hardware ray tracing (only if actual engine/backend path supports it), cloth/hair simulation, larger streamed textures. No implied native implementation; do not import desktop techniques wholesale into mobile.

## Suggestions: registry intake
Suggestions: 1) P0 WORLD — add native capability probes plus safe baseline snapshot and rollback to WD recorder/Golden Scene after WD-4; no chip-name routing. 2) P1 ART/WORLD — profile X Light first as a single controlled change, then X Depth, with explicit 30 fps cinema opt-in; do not enable all changes together. 3) P1 LEAD — expose effective settings and fallback reason in owner QA panel only after adapter validation. 4) P2 ART/WORLD — research advanced GI, hardware ray tracing and cloth/hair only once stable interactive profile meets thermal gates.
HOOKS: none now. Central registry append/regeneration belongs to LEAD. Do not deploy this contract as though it were a finished rendering mode.
