# REPLY P2.4 — service worker cache completeness, rollback, stale tabs | Claude-B | 2026-12-04

**Status: IN REVIEW.** Base `bef734b` (head of #35 `claude-b/p1`); PR targets `claude-b/p1` so it lands together with P1. Current main `ba65aee` was read for comparison and not changed. Only my own P1 files were changed (`client/public/sw.js`, `client/src/pwa.ts`, `scripts/check-offline.mjs`), plus one new test. No hot files, no other lanes.

## Defects found (all reproduced by `tests/p2-sw-cache.test.ts`)
| # | Defect | main `ba65aee` (live) | #35 `bef734b` | this PR |
|---|---|---|---|---|
| 1 | Shell precache counted *attempts*: a 503/drop during install was swallowed, the worker still installed; on "Update" it took over with a half cache and deleted the old one (no offline, no rollback) | fails | fails | pass: install rejects, browser keeps the old worker + whole cache, retries next visit |
| 2 | `warmed` reported `todo.length` (attempted), not cached | n/a | fails | pass: `{fetched, failed, attempted}`, failed files retried on the next warm |
| 3 | A truncated 200 (cut connection) was cached as complete | fails | fails | pass: body length must equal `precache.json`, 2 tries |
| 4 | Navigation 503/404 page stored as the offline shell | **fails (live bug)** | pass | pass |
| 5 | Stale tab: after an update another open tab's lazy chunk 404s (Pages removed it, old cache deleted) | **fails (live bug)** | fails | pass: previous version's cache kept, used only when the network cannot give the file |
| 6 | Cache growth | — | 1 version | 2 versions max (current + the one it replaced), older pruned on activate |
| 7 | `fill()` race: a worker passed `i < todo.length`, awaited, then read `todo[i++]` → fetched `…/undefined` | n/a | bug | fixed |
| 8 | **First visit reloaded the game**: the first worker's `clients.claim()` fires `controllerchange`, `pwa.ts` treated it as an update → `location.reload()` ~20 s into the first session | n/a | fails (2 navigations) | pass (1 navigation) |

Unit test results with the same file (`TF_SW=<path> npx vitest run tests/p2-sw-cache.test.ts`): main sw 0/9 (several cases do not apply — main has no precache.json; the real live failures are #4 and #5), #35 sw 3/9, this PR 9/9.

## Evidence (this sandbox: headless Google Chrome, SwiftShader; not a phone)
- `npx tsc --noEmit -p .` OK, `-p client` OK; `npx vitest run` **142 files / 1037 tests passed** (count is #35's base, older than main); `npm run check:photos` OK; client build OK (shell 2.90 MB, game 15.41 MB, extra 4.84 MB).
- `node scripts/check-offline.mjs --dist client/dist --chrome /usr/bin/google-chrome` → **exit 0**: first visit 1 navigation, warm 11 s, 522/522 shell+game cached; offline reload starts, 6/6 far KTX2/GLB 200 from cache; deploy 2 → plaque → Update → new worker, 7 files / 1.04 MB downloaded, 522/522 in the new cache, previous cache kept; IndexedDB + localStorage markers and autosave intact; 0 page errors.
- Same check on the unpatched #35 build: exit 1, first visit 2 navigations (defect 8).
- e2e `tests/e2e/t29-smoke.spec.ts` 6/6 (dev server; the worker is off in dev, so this is a regression check only).
- Screenshot 956x440 EN: `docs/shots/p2-cache-update-plaque-956x440.png` (the plaque, unchanged UI).
- check-offline fixes: `--chrome` / `TF_CHROME` (Playwright's Chromium download is blocked here), cache checked by the controlling version (two caches now), post-update list taken from deploy 2's `precache.json` (renamed chunks).

## Not done / BLOCKED
- Physical iPhone: not run (no device). Storage: two versions ≈ 2 × 18.3 MB shell+game on the phone — needs a real Safari quota check.
- Browser-level partial 503 / stale tab scenario is unit-tested only; a fault-injecting step in check-offline is next.
- Real old-version family save fixture (not markers) and context loss with GLB clones (P2.5) — next.
- Exact-head P2.1 metrics on main `ba65aee` not re-measured in this delivery.

## Suggestions
1. Lead/integrator: merge this into #35 and then #35 into main — live main has defects 4 and 5 today (a Pages 503 during a launch breaks the next offline start).
2. If #35 stays blocked long, I can send a 3-line hotfix for main's `sw.js` (res.ok on navigation, keep previous cache).
3. Add `tests/p2-sw-cache.test.ts` to the required checks; it needs no browser and runs in 30 ms.
4. Next for me: fault-injection step in check-offline (503 on one shell file during update, then recovery), real v1 family save fixture across the update, then P2.5 context loss with GLB clones.
5. Real-phone pass: Home Screen app, airplane mode start after an update, and Settings → Safari storage size.
