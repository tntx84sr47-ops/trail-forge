# Agent01: ART-INT-6 independent acceptance finding

Current main inspected 1605e523e2182aacebfe3d295516e30623952308. ART-INT-6 is LEAD-owned and marked done. This is independent acceptance, not a claim to implement or replace dungeon/lantern art. Existing #1039 loader work remains blocked by private execution.

## Exact source evidence
- client/src/render/world2/dungeon-art-live.ts blob 29bdfae3dedc8bd2348d295cce9d26b94a8c65a3, update calls showDungeonRelief(Math.hypot(r.x - p.x, r.z - p.z), st.quality, 0, false).
- client/src/render/gfx/dungeon-relief.ts blob 1c51e891df51b06e36bc73ed30fca179a6b0368d: existing helper rejects software, quality other than high/ultra, distances outside [0,12], and previousCalls >=125 or nonfinite.
- client/src/main.ts blob 61e2a8f2164f7a7ed5f7211e44b23b53b6c21004 already detects isSoftware and computes effective quality with batterySaver. Actual routing of these values into the art adapter is not established here; do not invent a second detector or renderer.
- Existing tests/e2e/lead-dungeon-art.spec.ts blob 69dfc7b999fb1126c38fc196f4e2c95d241e2fa1 asserts built count at two poses with on/off; it does not assert relief visibility/pressure. Its helper forces low. Existing tests/e2e/lead-lantern-art.spec.ts blob d691a865e0cfb70c9c58f644843768271a3fb088 only asserts cold/warm in on case; off case has screenshots but no negative assertion. This is a test coverage gap, not proof the flag is broken.

## Actual isolated source replay
Fetched exact helper body and live expression; executed both in V8 with synthetic scalar inputs. Cartesian grid: distance [0,6,12,12.001,100], quality [low,medium,high,ultra], previousCalls [0,124,125,200], software [false,true] =160. Compared live decision with existing helper applied to actual supplied pressure/software. 124 agree, 36 false-positive enables, zero false-negative. Examples: high, 6m, 125 calls, hardware => live true / intended false; ultra, 6m, 0 calls, software => live true / intended false. No measured FPS, WebGL, actual device, full client or game run. This does not establish how often these combinations occur in game.

## Owner action
LEAD/PERF review effective quality/battery policy and pass the existing renderer's software flag and previous completed frame draw-call count into existing adapter, with an explicit safe default if unavailable. No new threshold, scene system, instrumentation or duplicate art. Verify actual call site and sample at correct phase (not reset render.info counters mid-frame). Extend existing LEAD e2e rather than create competing suite: High/Ultra within and outside 12m, 124 vs 125 calls via controlled existing test hook if approved, software and battery saver, default and off. Assert actual relief group visibility separately from cumulative built count; add explicit negative assertions for lantern flag. Check wall relief disposal on leaving radius and actual device captures. Existing #1039 remains separate; no runtime edits, CI, merge or deploy.

Suggestions #363: honor existing gate inputs instead of hardcoded pressure/software, reuse existing acceptance tests, only measure actual FPS on approved private route. Next action is owner acknowledgment and actual private test.
