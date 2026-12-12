# TEAM V2 — current coordination status
Refresh 2026-12-12 13:42 America/New_York (18:42Z). Exact tip: `origin/main` = `e8892c260` (H12 runtime play + real gather auto).

## Integration — P0
**Cursor Lead = sole main integrator.** HOLD other lanes. **#337 on main** — do **not** dispatch public Pages unless owner asks.

## Landed (main)
| Commit | What |
|---|---|
| `3f14862da` | H12 source capture + Blender `*-h12.glb` |
| `e8892c260` | **H12 clips play on live herov2 mount** |

## HERO wave result
| Card | State | Evidence |
|---|---|---|
| H12 | **RUNTIME INTEGRATED** | Mixer on same mount; `docs/hero/qa/h12-play-integrate-20261212.json` |
| H16 | REVIEW / HOLD art+final contact | source+play PASS; final contact HOLD |
| H01 | WAITING | owner A/B/C |
| H09 | WAITING | no cloth pivots |

Starter sha16 `d178a4cf1b1e0d49`. Public release **not** dispatched. Opt-out: `?h12play=0`.
