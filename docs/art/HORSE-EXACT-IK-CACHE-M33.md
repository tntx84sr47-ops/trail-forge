# M3.3 — exact candidate deduplication (experimental)

Per-frame IK cache for the pinned horse-trunk-contact.mjs blob 7ea8a2ff90b245758bd8148ca673a420cb3ef7fb, rig legs ordered FL/FR/HL/HR, immutable candidate data and solver output. Exact JSON-compatible candidate signature, no coordinate rounding. Normalize tilt to the same effective wanted angle as the pinned solver: caps above mean terrain slope are equivalent. Only rootPreferenceY/maxTiltDeg options accepted for caching; delegate other/invalid values. Clear cache at every selector or render invocation; do not persist across frames or rigs. This is a scoped experimental adapter, not a generic IK cache. Signed-zero bitwise equality and arbitrary solver variants are not claimed.

## Executed proof
Actual near/mid glTF, eight fixtures (two interrupted command schedules x four slopes), 120Hz and irregular interleaved sampling. Exact function bodies evaluated in JS isolate in slope batches. Shadow independent full-search selector and uncached render candidate search: assert full JSON.stringify result equality on every selection, not merely root position. 7,712 fixed selection comparisons (includes repeat fixed ticks for jitter) + 3,840 off-grid comparisons = 11,552 full output comparisons, all equal, no rejects; common-tick/LOD root differences zero. Previous 48-rate results not re-run here; only 120Hz/jitter were rechecked. Initial exact-key-only trial also verified the two uphill cases. Follow-up null validation fix tested separately using 7 synthetic calls (6 actual solves); valid inputs unchanged, matrix was executed before this guard-only change. Node CLI not independently executed.

| Candidate calls, near LOD, one fixed sequence and one set of off-grid frames per fixture | Uncached requests | Actual cached solver calls | Reduction |
|---|---:|---:|---:|
| Fixed 120Hz selector | 113634 | 63259 | 44.33% |
| Off-grid render search | 102670 | 29646 | 71.12% |
| Total | 216304 | 92905 | 57.05% |

Worst candidate requests per fixed frame 408->256 actual solves; off-grid 675->234. These counts exclude original raw framewise recovery and shadow audit overhead; not full pipeline cost, wall-clock speedup, memory or FPS. JSON key and normalization overhead not benchmarked. Worst 120Hz local step remains .055649446m, irregular .042804438m, same as prior expanded reference. Still exceeds 3m/s pilot target in fixed path. Reproduce `node data/art-manifest/horse-exact-ik-cache-audit.mjs [slope]` with -.18/-.06/.06/.18. No native runtime integration or production promotion.

## Next gates / suggestions
P0 ART: instrument internal IK iterations and target geometry, remove repeated geometric precomputation, develop bounded candidate search with per-fixture nonregression and explicit fallback. P0 WORLD/QA: native device profile on iPhone/MacBook M2, actual frame timing, allocations, latency and matched visual/mesh/rider clearance; cache may cost more than it saves until profiled. P0 movement: unseen commands/terrain, turns/stops/gait transitions. Keep full reference and isolated experimental branch; no main edits.
