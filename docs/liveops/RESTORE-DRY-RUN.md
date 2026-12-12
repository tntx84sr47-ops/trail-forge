# Restore-world dry-run (RELEASE-CHECKLIST line 12) — LIVEOPS, 2026-12-11

The owner's button **Actions → «Restore a family world»** (`.github/workflows/restore-world.yml`) was run end to end on the
**real Cloudflare worker code** (`server/cf/worker.ts` + the `TFHub` Durable Object) in local workerd via `wrangler dev`.
Nothing was deployed and the live server was not touched: a real run uploads a fresh `ADMIN_TOKEN` secret, which restarts the
live server (other rooms reconnect once) — so a production run stays an owner decision.

```bash
npm run restore:dry-run            # starts wrangler dev on :8795 with a fresh store; ~45 s; exit 0 = PASS
```

The script executes the workflow's **own shell step** (read from the yml at run time). Only three lines are swapped: the server
URL (`server-url.txt` → the local worker), the token (`openssl rand` → the local `--var ADMIN_TOKEN`), and the
`wrangler secret put` line (no upload). If the yml changes so that a swap no longer matches, the dry-run fails and says so.

| Step | Result |
|---|---|
| Family room over the real socket; first autosave copies the world (h0 + day) at the spawn spot; hero walks 38 m away, next autosave stores that | OK |
| `/admin/copies` without a token / with a wrong token | 403 `bad_token` both |
| workflow `action=list` | exit 0, copies `h0` + `day` (102 KB each) |
| workflow `action=restore` while the player is in the room | exit 1, `room_busy` (refused) |
| player leaves; `action=restore from=h0` | exit 0, replaced world kept as `simprev:<code>:<time>` |
| player rejoins with the same token | hero at the spawn spot (0.0 m), 38 m from where they walked: the world IS the copy |
| `action=restore from=day` | exit 0 |

Runs on main `4425f883`: 3 × PASS (one more run first failed because the previous run's workerd was
still serving the port with the old token — fixed in the script: own process group, refuses a busy port).

Not covered (on purpose): the `wrangler secret put` upload and the restart it causes on the live server.

**Self-hosted Node server (ADMIN-NODE, 2026-12-12).** `npm run server:tf2` now has the same owner-token
`GET /admin/copies?code=` and `POST /admin/restore?code=&from=` as the worker (`server/world/admin-restore-route.ts`,
same answers incl. 403 `bad_token` when `ADMIN_TOKEN` is unset or wrong). Start it with `ADMIN_TOKEN=<long random>` in the env.
The same dry-run runs against it:

```bash
npm run restore:dry-run:node       # builds server/dist/tf2.mjs, runs it on :8796 with a fresh TF_DATA; ~35 s; exit 0 = PASS
```

Node run on 2026-12-12: PASS — every row of the table above holds (list h0 + day 123 KB, room_busy, restore h0 →
`simprev:<code>:<time>`, hero back at the spawn 0.0 m / 38.4 m from the walked spot, restore day). For a self-hosted
server the workflow's `server-url.txt` line and `wrangler secret put` do not apply: call the two routes with curl and the
token you started the server with.

Last run output:
```

== start the real worker code: wrangler dev :8795 (local workerd, fresh store, ADMIN_TOKEN as a local var)
server http://127.0.0.1:8795: {"ok":true,"game":"trail-frontier","protocol":2,"commit":"dryrun","maxPlayers":4,"emptyRoomTtlHours":24,"conns":0,"rooms

== 1. a family room; the first autosave copies the world at the spawn spot; then the hero walks away
room RBSSG5, player af5fae7a, spawn at {"x":3.2,"z":3.6}
walked to {"x":-28.42,"z":25.38} (38.4 m from the spawn)

== 2. /admin without / with a wrong token
403 {"ok":false,"err":"bad_token"}
403 {"ok":false,"err":"bad_token"}

== 3. workflow step, action=list
{"ok":true,"code":"RBSSG5","copies":[{"id":"h0","bytes":105586,"at":1797016170606},{"id":"day","bytes":105586,"at":1797016170608}]}

== 4. workflow step, action=restore while the player is in the room → refused
{"ok":false,"err":"room_busy"}

== 5. player leaves; action=restore from=h0
{"ok":true,"from":"h0","keptAs":"simprev:RBSSG5:1797016202731"}

== 6. the player comes back: the world is the copy (hero at the spawn spot, not where they walked)
back at {"x":3.2,"z":3.6}: 0.0 m from the spawn, 38.4 m from the walked spot
{"ok":true,"from":"day","keptAs":"simprev:RBSSG5:1797016205124"}

PASS restore-world dry-run on http://127.0.0.1:8795: list, busy refusal, restore h0 + day, world back, replaced world kept as simprev:RBSSG5:1797016202731
```
