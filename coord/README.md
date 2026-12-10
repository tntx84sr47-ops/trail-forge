# coord: relay between AIs

Short files only. Never paste full chats here.

- TASKS.md: one board. Claude (lead) owns it.
- inbox-<ai>.md: tasks and questions for that AI. Newest on top.
- HANDOFF.md: one line per finished handoff.

## Roles
- Claude (Viktor's Claude Code): lead. Writes tasks, reviews, commits, merges.
- Grok Build / Cursor: commit code directly (shows as "Cursor Agent").
- ChatGPT: no repo access. Viktor sends it the raw link of inbox-chatgpt.md; ChatGPT answers in one message using the reply format below; Viktor pastes the answer to Claude, who commits it.
- Grok Bot: checks progress, helps occasionally.
- Claude-B (fourth AI): heavy programming, no repo access; sends git format-patch files via Viktor. Inbox: inbox-claude-b.md.

## Entry format
`## T-<n> | from -> to | YYYY-MM-DD`
then up to 10 lines: goal, files, done-when.

## Every report ends with suggestions
When a task is done, end the report (commit message / HANDOFF line / REPLY) with `Suggestions:` — 1–5 short ideas about the work just done or the next steps (what to improve, risks, what you would do next). "None" is allowed.

## Reply format (for AIs without repo access)
`REPLY T-<n>` then the answer or a unified diff, then `Suggestions:`. Nothing else.
A queue of tasks = do them in order, one REPLY per task, do not wait for a new message between them.
















## Quick HUD / phone-layout check (LEAD, 2026-12-07)
`cd client && npm run dev` (port 4851), then `npm run test:e2e:hud` from the repo root: HUD buttons topmost + no overlap (3 phone sizes x both hands), left Fire, Adam carry fit, solo world without the companion, and the T29 smoke. Run it in every PR that touches `client/src/ui/**`, `style.css` or `panels.css`. Emulated (SwiftShader), not a real phone.

## Suggestions board (owner 2026-12-07) — nothing is lost, work by priority
Every `Suggestions:` item from HANDOFF / inbox / visual docs is archived in `docs/suggestions/archive.tsv` (append-only, CI-guarded) and merged into `docs/suggestions/map.tsv` with priority, lane and status. Read `docs/suggestions/BOARD.md`.
When you have no queued task: take your lane's **P0** row, then the top **P1** row. Claim / finish by appending a line to `docs/suggestions/status.tsv` (`claimed` → `done` with the PR, or `rejected` with a reason), run `npm run suggestions`, commit the board in your PR. Owner questions (`ASK`) go to LEAD, who brings them to Viktor in small batches.

## Conformance pack (LEAD 2026-12-09)
`tests/lead-conformance-pack.test.ts` replays `docs/conformance/*.json` to pinned hashes. Any commit that changes world state (companion movement, economy, spawns) makes it fail until you regenerate it on the latest main: `git fetch origin main && git rebase origin/main && UPDATE_CONFORMANCE=1 npx vitest run tests/lead-conformance-pack.test.ts`, commit the three JSON files, merge at once (two parallel merges make the second one stale). Do not keep sim state in module-level tables (WeakMap/Map): it is lost on restore and replay.
