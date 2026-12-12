# BUILD-ID — a deploy now copies each family world before the new build opens it (LIVEOPS, 2026-12-12)

**What was wrong.** SAVE-SAFE-1 (`server/world/room-premigrate.ts`, LEAD) keeps `simpre:<code>:0|1` — the world exactly
as the previous build left it — the first time a *different* build opens a room. The build id came from
`process.env.TF_BUILD_SHA`. The Cloudflare worker runs without `nodejs_compat`, so there is no `process` there, and
`deploy-server.yml` never passed the variable either: the id was always `sv<SAVE_VERSION>` (`sv4` today). On the live
server the copy was made only on a save-format bump, **not on an ordinary deploy** — the case it was written for
("the new build loads the world fine but migrates it wrongly").

Proof (local workerd, the worker line as on main before this fix, `--var TF_BUILD_SHA:<A>` set): `saveBuild=sv4`, step 1 of the proof FAILS.

**Fix.** No owner secret is needed — a commit sha is not a secret.
- `deploy-server.yml`: `wrangler deploy ... --var "TF_BUILD_SHA:${GITHUB_SHA}"`.
- `server/cf/worker.ts`: `new Hub(store, { build: buildIdFromSha(env.TF_BUILD_SHA) })` (env, not `process.env`).
- `server/world/hub.ts`: `HubOpts.build` → `PreMigrate`; `/health` shows `saveBuild` (the id SAVE-SAFE-1 compares).
- `server/world/build-id.ts`: first 12 characters of a plain id; anything odd → the old fallback.
- The Node server is unchanged: it still reads `process.env.TF_BUILD_SHA` (or `sv<N>`).

**Proof on the real worker code** — `npm run build-id:proof` (wrangler dev, fresh store, ~60 s):

| Step | Result |
|---|---|
| build A starts | `/health` `saveBuild=aaaa1111bbbb` |
| family room created by A, host leaves | saved |
| same store, build B starts (a deploy) | `saveBuild=ffff6666aaaa` |
| host comes back | «worldCopies» = one copy `aaaa1111bbbb → ffff6666aaaa` |
| B restarted (not a deploy) | still one copy |

**What it means for the family.** After every server deploy the world menu → «Копии до обновлений / Copies before
updates» has the world as it was right before that deploy (two newest kept, ~120 KB each). Nothing is deleted.
How to see it on the live server: `<server>/health` → `"saveBuild"` equals the first 12 characters of the deployed commit.
