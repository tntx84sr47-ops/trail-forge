# Live-world invariants on the server (LIVEOPS S-b7e4cd5, P0)

**Для Виктора (RU).** Сервер каждые 5 минут проверяет каждый живой мир: не раздвоился ли уникальный предмет, нет ли невозможной прочности, отрицательных монет и т. п. Проверка **только читает**: мир не меняется, не чинится и не закрывается. Если мир стал хуже, чем был при загрузке, сервер пишет это в журнал и **перестаёт перезаписывать часовые резервные копии** этого мира, чтобы хорошие копии сохранились для восстановления (Q9). Как только всё снова в порядке, копии продолжаются.

## What runs
- `server/world/room-invariants.ts` — `RoomWatch`: `checkInvariants` (shared/invariants.ts, ITEMS I2) on each live room, right after its autosave, at most every 5 min.
- First check after a room loads = its **baseline** (an old save may carry an old issue; that alone pauses nothing).
- Count above the baseline = **worse**: one log line per change, the hourly backup ring (room-backup.ts) skips the room; the autosave and the daily copies (Q9) are unchanged.
- Never throws into the hub; a failing check is counted (`invErrors`). Bounded: one record per live room (dropped on unload), the last 50 log lines, ≤ 5 sample issues per room.
- Cost: ~0.05 ms (test world) to ~1 ms (fresh room on the Node server).

## Where to look
- `GET /health` (open): `invChecks, invRooms, invIssueRooms, invWorseRooms, invErrors, invMaxMs` — numbers only.
- `GET /admin/invariants` with `Authorization: Bearer <ADMIN_TOKEN>` (the LEAD Q9 admin secret, set by the deploy from the `TF_ADMIN_TOKEN` repo secret): every room with issues (code, mode, kinds, ≤ 5 samples, baseline, worse) and the change log.
- Server log lines start with `[tf2] invariants`.

## If a family world is worse
Nothing happens to it by itself. The owner (or LEAD) restores it from a copy with the Q9 Action ("Restore a family world") when nobody is in it; the good hourly copies are still there because the ring paused.

Tests: `tests/liveops-room-invariants.test.ts` (pure watch + a real Hub: dup uid → backups paused, fixed → resumed, /health counts, owner route).
