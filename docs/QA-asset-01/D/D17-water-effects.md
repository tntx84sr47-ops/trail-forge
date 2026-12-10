# QA-D D17 — water effect pool and resource lifetime
Pin main 799892628b2b5f8a5139fc52b764dca19e951bed. splash-drops.ts blob 1863534a2fb255aa885850eb4fb41084f3d014c7, shared/world/splash.ts c546b96209036f16acb401ac6d6b97bfed49a7ba, croc-ripple.ts 71374fc926a665cef3d40572a4dd1299e2e38e98, water-entry.ts ff7df84e3b417d788d5ce72b33c7d435c3a387ca. Exact SplashDrops class and splashRate executed in V8 after removal of TS annotations, with mock Three constructors. Not an actual shader/renderer test.

## Baseline pool
30 seconds per rate, constant 6m/s velocity, depth .3m, surface0, then one second dry. 6,750 wet updates total; 225 dry updates.
| Update Hz | Emitted | Peak live | Nonfinite position frames | Live after dry |
|---:|---:|---:|---:|---:|
| 15 | 1199 | 22 | 0 | 0 |
| 30 | 1199 | 22 | 0 | 0 |
| 60 | 1199 | 22 | 0 | 0 |
| 120 | 1200 | 22 | 0 | 0 |
All dry final points.visible=false. One-particle rounding difference within 30s. Pool capacity64, CPU typed arrays positions768+velocities768+ages256=1792 bytes; geometry position array shared with pos, not double counted as JS allocation. GPU overhead and actual upload unmeasured.

D-41 P2: 10s synthetic single update from initial state, depth .3, 6m/s velocity, emits400 particles into 64 slots then advances all by 10s and expires all (live0). If caller already clamps dt, this is mitigated; actual caller frame budget not yet verified. Avoid catch-up burst after hidden/resume, check dt validity and cap emission work per update, preserve ordinary frame behavior. No live hitch measured.

D-42 P2: CrocRipples.last map stores croc/alligator ID->animation and has no deletion of absent IDs in update. By contrast WaterEntryWatch prunes absent logs. Potential stale ID state and retained entries in long-lived viewer with changing animal IDs; verify authoritative population lifecycle and world/view teardown. No actual leak demonstrated. Source-review only.
D-43 P2: CrocRipples ring path bounded MAX14, expires and disposes individual material, shared ring geometry, wake ring and SplashDrops points persistent. No explicit dispose method in these classes. Inspect scene teardown ownership before adding disposal; avoid double-disposing shared resources. At most 14 dynamic rings plus wake plus points =16 nominal visible effect objects, each ring 40 segments /80 triangles (mesh primitive count estimate, not actual draws). Actual GPU lifetime and blend overdraw pending.
Suggestions: WORLD/LEAD verify dt contract, prune absent IDs if needed, test teardown and effect caps in real Three; QA-F matched river/lake effects day/night/rain; no QA edit to runtime or source assets.
