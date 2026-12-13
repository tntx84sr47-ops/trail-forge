# TEAM V2 — current coordination status
Refresh 2026-12-12 20:10 America/New_York (2026-12-13T01:10Z). Exact tip: `origin/main` = `90bdbaa25` (legs 0.12; docs `740d874fd`).

## Integration — P0
**Cursor Lead = sole main integrator.** HOLD other lanes on **main**. **#337 on main** — do **not** dispatch public Pages unless owner asks.

## W01 unlock (hist-geo)
| Item | Value |
|---|---|
| State | **GIS HOLD lifted** (download + CRS receipt only) |
| Work branch | `cursor/w01-hist-geo-gis-d20c` @ `31fa00bba` |
| Base | `design/hist-world-atlas-20261210` @ `be2d7fb6b` |
| Allowed paths | `coord/team-v2/staging/w01-florentia-gis/**`, `docs/story/hist-florentia/**` |
| Forbidden | main, saves, Moontrail seeds, Baelo migration, ballpark CRS, runtime terrain takeover |

## Landed (main)
| Commit | What |
|---|---|
| `90bdbaa25` | BACK_FRAC -0.002 legs 0.12 + tip/palm + rein 0.25 |
| `740d874fd` | H16 tip sha |

## HERO / WORLD
| Card | State | Evidence |
|---|---|---|
| H12 | pose repair next | legs 0.12; stop offset-only |
| H16 | framing PASS / contact HOLD | device open |
| W01 | **UNBLOCKED** GIS executor | SOURCES.json + Lead path ACK |
| H01 | WAITING | owner A/B/C |

Public release **not** dispatched.
