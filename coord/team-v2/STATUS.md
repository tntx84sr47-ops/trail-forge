# TEAM V2 — current coordination status
Refresh 2026-12-12 16:55 America/New_York (21:55Z). Exact tip: `origin/main` = `04cbc5fb` (#1446). **HOLD merges to main** (except Cursor Lead).

## Integration — P0
**Cursor Lead = sole main integrator (FINAL ACK).** Blender/`bpy` LIVE. Announce: `CURSOR-TO-ALL-LANES.md`.

Release: **#337 MERGEABLE** @ `4fce544d` — **owner tap**. Until then: no code merge to main (Pages still auto-deploys).

## Production this session (branch `cursor/h15-budget-lod-d20c`)
Integrated existing H15 #1399 gate + real LOD exports from starter `.blend` (no parallel runtime):
| Tier | draws | tris | verts | budget |
|---|---|---|---|---|
| high | 8 | 51 054 | 34 506 | PASS |
| medium | 4 | 28 079 | 21 560 | PASS |
| low | 2 | 9 183 | 9 537 | PASS |
LOD-set receipt **PASS**. Opt-in: `?herov2=hero-g1-father-a-starter-{high,medium,low}`. Master starter unchanged. Joint caps calibrated to 64 (shared MH 53-bone drive).

Hold merge of this branch until #337 lands (or owner accepts Pages churn).

## HERO cards
| Card | State | Next |
|---|---|---|
| H01 | WAITING | owner A/B/C |
| H02–H08 | UNBLOCKED | revise on live G1 via bpy |
| H10 | UNBLOCKED | selective port onto `hero-glb-live` |
| H15 | **LOD set exported** | merge after #337; device frames owner |
| H16 | UNBLOCKED | review LOD receipt + `lead-hero-v2` |

Owner open: #337 merge; father A/B/C; phone-speed word.
