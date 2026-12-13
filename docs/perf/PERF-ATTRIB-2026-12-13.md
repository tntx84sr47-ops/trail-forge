# PERF-ATTRIB 2026-12-13 — where the HIGH-quality triangles went (LIVEOPS)

Question: since the 12-07 records, the high-quality frame has grown from about 90–100k triangles to 180–300k. The e2e budgets in
`t5-village`, `k12`, `k17` (perf) now fail on high. Which layer grew, and who owns it?

Method: `tests/e2e/liveops-perf-attrib.spec.ts` (skipped unless `PERF_ATTRIB=1`).
- The spec boots with quiet hints and catches Scene and WebGLRenderer through three.js's `__THREE_DEVTOOLS__` 'observe' event. `main.ts` is not touched.
- It hides each top-level group in turn and measures the drop in `renderer.info.render.triangles`. It goes deeper into large unnamed groups.
- Spots: sand (150,-195), the root_caves door +14 x, villages[0] +25 x; quality low and high.
- Builds compared: main `71839ea` vs `7a9cd308` (12-07). SwiftShader, 956x440.

```
PERF_ATTRIB=1 PERF_TAG=now TF_APP=http://127.0.0.1:4851/ npx playwright test tests/e2e/liveops-perf-attrib.spec.ts --trace off
```
The output goes to `test-results/perf-attrib/<tag>.json`.

## Frame totals (high)

| Spot | 12-07 | now | delta |
|---|---|---|---|
| sand | 93k | 180k | +87k |
| cave door | 85k | 300k | +215k |
| village | 103k | 218k | +115k |

## Per-layer (high, now)

| Layer | sand | cave | village | 12-07 | Owner |
|---|---|---|---|---|---|
| terrain | 75k | 75k | 75k | 64.8k | WORLD |
| habitat-live (`gfx-live.ts` HabitatLive → `habitat-art-view.ts`) | 59k | **184.6k** | 58.7k | — (not wired) | LEAD / ChatGPT art |
| hero (player rig) | 25.9k (19 calls) | 25.9k | 25.9k | 11.7k (18 calls) | HERO |
| NPC yard layer (npc-seat / npc-yard-tree / npc-yard-stone / npc-far) | — | — | 30.3k | — | LEAD (Agent07, 12-11) |

On low, habitat-live is off. Low frames stay near the old numbers, so the phone budget (`data/perf-budget.json`, lite 200k) is not at risk. It is the HIGH and MEDIUM tiers that lost their headroom.

## Why the cave spot is 3x
- `HabitatArtView` caps by plant **count**: `LIMITS` = low 180, medium 420, high 760, ultra 1000. It sets no limit on triangles.
- Plant kinds differ by 10x: bunchgrass 63 / sedge 51 / lilypad 30 tris against fern 280 / palmetto 266 / sapling 318 / scrub 274.
- Forest habitat near the cave is fern/palmetto/sapling heavy, about 243 tris per plant. So 760 plants come to 184.6k tris; at medium, 420 plants come to 101.6k.
- Meadow and village are grass-heavy, about 77 tris per plant. So the same 760 plants come to about 59k.

## Proposed fix (for LEAD; not applied — not a LIVEOPS file)
Add a triangle budget next to the count cap. `habitatPatch` already sorts points nearest-first, so cutting the tail drops only the far plants:

```ts
// habitat-art-view.ts, rebuild(): after points=habitatPatch(input).slice(0,this.cap)
const TRI_BUDGET={low:20e3,medium:40e3,high:60e3,ultra:120e3}; // per quality
let acc=0,keep=0;for(const p of points){acc+=triOf(p.kind);if(acc>budget)break;keep++;}
points.length=keep; // triOf = cached habitatPlantGeometry(kind) position.count/3
```

I measured this as a temporary local patch (reverted, not committed), on high:

| Spot | habitat tris | habitat instances | frame tris |
|---|---|---|---|
| cave, now | 184.6k | 760 | 296.5k |
| cave, budget 60k | 59.7k | 248 | **171.6k** |
| village, now / budget | 58.7k | 760 | ~218k (unchanged, already under) |

Visual check (cave door, high), viewed:
- `docs/shots/liveops-perf-attrib-cave-habitat-now-956x440.png`
- `docs/shots/liveops-perf-attrib-cave-habitat-budget60k-956x440.png`

The undergrowth near the hero stays just as dense. Only the far band of saplings thins out, and the horizon shows grass instead of a sapling wall.

## Other hand-offs
- **HERO**: the hero rig went from 11.7k to 25.9k tris (+14k on every frame, every quality). Worth a LOD or merge pass for far/third-person views.
- **LEAD (Agent07 NPC yards)**: 30k in one village view. `npc-yard-tree` is the largest part, so it could share the existing tree LOD/impostor.
- **WORLD**: terrain went from 64.8k to 75k (+10k). This is small and probably a deliberate detail bump, so no action.
- **perf e2e budgets** (`t5-village` 20k gate etc.) measure high, where SwiftShader is not the phone path. Owners should decide whether to gate on `quality=low` (the phone tier) or keep high with a new number once the habitat budget lands.

## Applied 2026-12-13 (PERF-HABITAT-BUDGET, LIVEOPS)
The budget lives in `client/src/render/habitat-budget.ts`: medium 40k, high 60k, ultra 120k. It is wired with 2 marked LIVEOPS lines in `habitat-art-view.ts`, and `?habbudget=0` switches it off for an A/B. Tests: `tests/liveops-habitat-budget.test.ts`.

On open flat ground (the worst case), the kept near ring is ≥ 7.7 m in every region at high; the lake stays whole.

| | before | after |
|---|---|---|
| cave door, high (frame) | 296.5k | **175.6k** |
| sand, high | 180k | 180k (habitat 59.4k, already under) |
| village, high | 218k | 222.6k (habitat 58.7k, already under) |
| k17 dungeons, high | up to 305k | 173–183k → **k17 green** |
| k12 fights, high | up to 302k | 177–198k → **k12 green** |

`t5-village` is still red at 27.5k > 20k. The cause is the NPC yard layer (LEAD, Agent07), not habitat.
