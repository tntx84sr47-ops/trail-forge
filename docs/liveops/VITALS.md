# Hub vitals in /health (LIVEOPS S-06d3063, S-d5d2fa3, S-d9e4140, S-893717a)

**Кратко (RU):** сервер теперь сам говорит, как ему живётся. Откройте `/health`:
`pumpAvgMs` — сколько миллисекунд занимает один шаг всех живых миров (норма — единицы мс);
`pumpGapMs` — как часто шаги реально идут (норма ≈ 50; 100+ значит, сервер не успевает);
`slowRoomMs` — самый медленный мир за последние 10 минут; `rosterRestored: true` — при старте список миров был повреждён
и открыт из копии (ничего не потеряно, но стоит посмотреть логи). `snapMaxBytes` — размер самого большого мира,
`estStoreBytes` — примерно сколько места занимают все миры вместе с копиями (×5). Коды миров в `/health` не показываются: это ключ входа.

## Fields (added to the existing /health JSON, Node and Cloudflare)
| field | meaning |
|---|---|
| `pumps` | pump steps since the hub started |
| `pumpMs` / `pumpAvgMs` / `pumpMaxMs` | last / smoothed / max (last 10 min) time of one pump, ms |
| `pumpGapMs` | smoothed time between pump starts (the timer is 50 ms) |
| `pumpClock` | `ok`; `idle` (no live room yet); `frozen` — Cloudflare Workers do not advance the clock while code runs, so per-pump time reads 0 there; trust `pumpGapMs` instead |
| `slowPumps` | pumps that took ≥ 30 ms |
| `slowRoomMs` | slowest single room step in the last 10 min (a room's first 5 steps build its world and are not counted) |
| `slowRooms` | rooms that were logged as slow |
| `snapRooms` / `snapMaxBytes` / `snapTotalBytes` | worlds saved since start; the biggest and the sum of their latest snapshots (S-159782a) |
| `estStoreBytes` | `snapTotalBytes` × 5: the live snapshot + 3 hourly backups + 1 daily copy per room (an estimate; a refused world makes no backups) |
| `rosterRestored` | the room roster (`meta`) was damaged at start and opened from `meta:bak` (COMBAT VQ2-b) |

Slow rooms are logged (private server log, not /health) as `[tf2] slow room <code>: <ms> ms in one step (>= 30)`, at most
once per room per 10 minutes. A world whose snapshot passes 4 MB is logged once: `[tf2] big world <code>: N MB (x5 copies stored)`.

Measured on the Node server (one family room, this container): pump 2.6 ms avg, gap 50.3 ms, slowest room step 12.3 ms. A new v2 world: snapshot 289 KB, ≈ 1.4 MB stored with its copies.

Code: `server/world/hub-vitals.ts` (read only; never changes a room). Hooks in `server/world/hub.ts` marked `==== LIVEOPS ==== S-06d3063`.
Tests: `tests/liveops-hub-vitals.test.ts`.
