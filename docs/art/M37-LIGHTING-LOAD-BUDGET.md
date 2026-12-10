# M3.7 — lighting load ceilings (WORLD authority consumer)
Previous head d7e65e8. Existing client/src/render/quality.ts owns AutoQuality and DrawGovernor; M3.8/WD owns measured device acceptance; Frontier X already has its own gated opt-in session. This tranche adds no second FPS governor, global tier selector, telemetry collector, GPU measurement or renderer mutation. ART candidate only.

## Contract
lighting-load-budget.mjs validates host-issued schema 1 budget {authority:"world-quality",level,issuedAt,expiresAt,thermal,memory,deviceLost,renderFailure,batterySaver?,allowFrontier?}. Times are monotonic seconds, expiry max 10 s after issue. Authority is a trusted in-process host contract, not cryptographic authentication; never accept user/network values. Host must refresh with actual current clock and pressure; stale/future/malformed/missing required budget or critical state requests rollback to previously validated safe settings. Serious thermal or battery saver -> minimum; fair thermal or memory warning -> at most reduced. Unknown pressure/render state fails closed. Host owns recovery cadence, telemetry, actual applied resource state, quality decisions and rearm; this consumer does not accumulate headroom or authorize upgrades. Existing labs can omit budget for backward compatibility; production host MUST set requireLightingBudget=true. No runtime uses this path yet.

LightingFrameCoordinator accepts optional budget, nowSeconds and requireLightingBudget; non-full budget resolves stable tier without Frontier X, full requires explicit allowFrontier=true plus existing admission. Host MUST revoke/lock Frontier session on pressure and require re-admission/manual rearm per existing X guard, not replay an old decision on recovery. This function does not implement that state mutation. Constraints never raise a stable tier or override other owner. "off" means owned effect explicitly disabled, not release to legacy writer. Adapter must implement these commands transactionally; if an owned path cannot safely be changed/disabled use rollback. Avoid allocation/compilation on frame loop, use verified preallocated resource pools or switch at safe boundary. Shadow map 1024 allowed only with verified path; otherwise off. Existing non-M3.7 effects require their owner to enforce global ceiling. Minimum keeps key, ambient, exposure, basic fog and material responses; does not imply zero GPU work.

## Synthetic scenario (Ultra, all paths admitted)
| Level | Directional shadow map | Local lights | Local shadow lights | Volume steps |
|---|---:|---:|---:|---:|
| full | 2048 | 5 | 1 | 24 |
| trim | 2048 | 5 | 0 | 0 |
| reduced | 1024 | 2 | 0 | 0 |
| minimum | 0 | 0 | 0 | 0 |
Trim also changes owned local reflection to environment, volume to analytic fog, disables owned bloom; reduced disables owned contact, minimum additional foliage detail. Caps are not actual renderer resource use. Recovery sequence was deliberately driven by host test, not an autonomous timer. Base exposure gain 1.5691681957935015 throughout fixed night/rain/forest scenario. No FPS gain or thermal reduction inferred. 2048² -> 1024² means 75% fewer texels in a single nominal map, not memory/overall GPU savings (cascades and allocations depend on engine).

## Verification
node client/src/render/gfx/lighting-load-budget-check.mjs
node client/src/render/gfx/lighting-frame-coordinator-check.mjs
Exact committed pure logic via V8 import/IO/assertion adapters: new 7,597 assertions PASS across 1,260 frames (seven host-issued cap phases), prior 7,270 assertions PASS across 1,440 frames. Verified limits, no competing owner writes, invalid/expired budget restore signal, X permission, unchanged fixed-scene exposure. Standalone Node CLI, Godot, CI, physical Apple device, shader allocation and rendered appearance NOT run. No new screenshots. Native adapter is unchanged, does not consume this policy. WD-4/M3.8 remain unaccepted.

## LEAD / WORLD suggestions
P0: feed ceiling from single existing quality owner and actual platform telemetry, require fresh budget and explicit safe baseline; map to existing AutoQuality/DrawGovernor rather than add another regulator. P0: lock X session on pressure and do not rearm based only on cap recovery. P1: validate real frame cost and actual resource release/reallocation at each cap, test night path visibility and hitch-free transitions. P1: existing WD recorder log requested/effective cap, owner, actual renderer and fallback, test 30–60 min sessions on real iPhone/M2. No new telemetry infrastructure. No godot/**, main or hot-file edits; no deployment.
