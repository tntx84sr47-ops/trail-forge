# M3.8 tranche 21 — consolidated water review and integration gate
Parent #913 at 9b556a6694e34482c825d004c501da99c45944e0. Stacked PRs #851 → #893 → #901 → #903 → #904 → #907 → #908 → #911 → #913 → this tranche. All were open at check; do not treat stack as merged. No edits to main, runtime, physics, or other agents.

## One review API
water-integrated-review.mjs composes geometry-derived normal, procedural wave normal, existing M3.7 rain normal (slope combination), M3.7 lighting bridge, water optics, shoreline mask, and optional caustic diagnostic. Explicit host weather/time/view inputs, no clock, state, or exposure ownership. Caustic is not applied to lighting until real receiver-space mapping is available. Missing rain provider has neutral fallback. The existing MARINE FX geometry is separate; do not run duplicate wake or rain pools.

| Proposed tier | Wave layers | Rain provider tier | Caustic diagnostic |
|---|---:|---|---|
| Mobile | 2 | low (disabled) | off |
| Balanced | 4 | medium | off |
| High | 6 | high | on |

These are review presets, not device-performance claims. 11,182 Float32 XYZ positions × 5 weather/time presets × 3 tiers = 167,730 integrated samples. 1,119,192 canonical and 2,032 synthetic assertions passed in V8. All sampled normals unit length, output finite and nonnegative, foam bounded, caustic not applied. 24,078 valid high-tier caustic diagnostic evaluations. No new triangles.

## Resource optimization
Two normalized 8-bit channels replace two Float32 masks: 8→2 bytes per vertex. Actual expanded arrays packed from 451,248→112,812 bytes; maximum canonical absolute error .001959724 (0.196 percentage points). Indexed equivalent at existing 11,242 vertices is projected 89,936→22,484 bytes, saving 67,452 bytes (75% of masks, ~8.1% of prior 832,300-byte water payload). No packed glTF or GPU resource uploaded. Evaluate RG8 vertex attributes or derivation from depth; validate alignment, interpolation, and backend support.

## Reproduce
Run `node data/art-qa/m38/water-integrated-review.test.mjs` and `node data/art-qa/m38/check-integrated-water.mjs <world-root> <lighting-root> <rain-root>`.
Use pinned WORLD #873 b249ea89834a10ea691bfc93f87b1e54d8f0651b; lighting #853 7cf898a6962352c88db09878f7c04183884f1650; rain c4f4d0880c5c2001263f0ec812e3f7a051cbb1db. CLI refuses blob mismatches. CLI authored but not executed in Node here; exact pure canonical logic and fixture logic executed through V8 adapters. Prior individual tests not all rerun in this tranche. Current main world revision differs; revalidate on approved source.

## P0 acceptance and owners
- LEAD/WORLD: reconcile stack against current main, approve WD-4, live water query and visual/physical height agreement (up to .108m local lift). Assign single renderer and light/clock owner.
- WORLD/ART: compile native shader variants and integrate in private review worktree, import actual assets, validate actual bottom receiver and reflection sampling, confirm existing MARINE/FAUNA contact events.
- QA: actual same-camera baseline/candidate/restored captures across five weather modes and near/far camera, wet/dry edges, ford, confluence, boats, actors. Verify real Metal backend on iPhone and MacBook M2. Capture failures as well as successes.
- PERF: capture CPU/GPU frame times, p95/p99, overdraw, memory/thermal soak; establish tier selection based on measurements, not marketing hardware labels. Prove safe restore and optional-effect fallback before deploy.
- LEAD append intake once and regenerate registry. No merge or deployment requested.
