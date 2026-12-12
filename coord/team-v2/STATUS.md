# TEAM V2 — current coordination status
Refresh 2026-12-12 17:08 America/New_York (22:08Z). Exact tip: `origin/main` = `04cbc5fb` (#1446). **HOLD merges to main** (except Cursor Lead after #337).

## Integration — P0
**Cursor Lead = sole main integrator (FINAL ACK).** bpy LIVE. `CURSOR-TO-ALL-LANES.md`.

Release: **#337 MERGEABLE** @ `4fce544d` — **owner tap**. Code packages wait on it (Pages still auto-deploys).

## Production packages (ready, not on main yet)
| Branch | What | Gate |
|---|---|---|
| `cursor/h15-budget-lod-d20c` | #1399 budget + real high/med/low LOD GLBs from starter blend | lod-set PASS; Khronos 0 err |
| `cursor/h10-wrist-anchors-d20c` | Selective H10 → `hero-glb-live` (wrist follow; no L/R swap) + LOD GEAR_HIDES aliases | `lead-hero-v2` **6/6** |

Opt-in LOD: `?herov2=hero-g1-father-a-starter-{high,medium,low}`. Master starter unchanged.

## HERO
| Card | State | Next |
|---|---|---|
| H01 | WAITING | owner A/B/C |
| H02–H08 | UNBLOCKED | bpy revisions on live G1 |
| H10 | **selective port ready** | merge after #337 |
| H15 | **LOD set ready** | merge after #337; device frames owner |
| H16 | UNBLOCKED | review LOD + H10 receipts |

Owner open: merge #337; father A/B/C; phone-speed word.
