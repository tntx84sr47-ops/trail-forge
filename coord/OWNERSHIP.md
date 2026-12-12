# OWNERSHIP — who may edit which files (so nobody breaks anybody's work)

Rule 0: **one writer per file at a time.** If a file is not in your zone, you do not edit it: you add a NEW file in your zone and ask the lead for a hook (max 1–3 lines) in your report.

## Hot files — Cursor Lead only (as of 2026-12-12 FINAL ACK)
`client/src/main.ts`, `shared/create-game.ts`, `shared/types.ts`, `client/src/ui/hud.ts`, `shared/index.ts`, `.github/**`, `coord/TASKS.md`, `vitest.config.ts`.
Others: write the feature as a separate module with an exported `registerXxx()` / pure function + tests, then write in the report the exact hook line you need. Cursor Lead wires it. Exception: Grok may edit hud.ts only INSIDE a block marked `// ==== GROK:<panel> begin/end ====` that he adds once (lead does not touch inside it). **All lanes HOLD merges to main** — see `coord/team-v2/CURSOR-TO-ALL-LANES.md`.

## Zones
| Who | May edit (new files welcome) | Must NOT touch |
|---|---|---|
| Grok/Cursor | `client/src/ui/panels/**`, `client/src/start/**` (title/profiles/creator), `client/e2e/**`, `tests/e2e*`, perf tooling, `docs/QA*` | hot files, `shared/combat/**`, `data/story/**`, art |
| ChatGPT (patches/zips) | `data/art*/**`, `docs/art/**`, `docs/world/**`, `docs/story/**`, `data/story/**` (text only), `client/src/render/gfx/**` (new dir), `client/src/audio/bank/**`, `client/src/labs/**`, item icons | any file outside its zone except as ONE small hunk listed at the top of the REPLY as "HOOKS" |
| Claude-B (patches) | `shared/combat/boss-<id>.ts` (one NEW file per boss), `tests/b1-*.test.ts` | `shared/combat/bosses.ts` except one registry line; hot files |
| Lead | hot files, `shared/**` core, merging, CI, TASKS | — |

## Delivery rules for patch AIs (ChatGPT, Claude-B)
1. Base every patch on the CURRENT `origin/main` HEAD (name the commit in the REPLY). Re-base before delivering if HEAD moved.
2. No whitespace/format churn: do not reformat, do not re-indent, do not reorder imports (we had a 3000-line main.ts diff from this).
3. Patch must contain only files from your zone + the declared HOOKS. A patch touching a hot file beyond HOOKS is rejected unread.
4. One topic per patch; keep the previous patch name only if it is superseded (say "supersedes X").
5. Every REPLY: `Base:`, `Files:`, `HOOKS:`, `Tests:` (what you ran — or "not run"), `Suggestions:`.

## Rules for direct pushers (Grok)
1. `git fetch && git rebase origin/main` right before every push; never `--force`.
2. Small commits, one topic, touching only your zone. If you must change a shared file, ≤20 lines, and say so in the commit message.
3. coord/HANDOFF.md and inboxes are append-only: add a line at the END; on conflict keep both sides.
4. Never edit `.github/**`. Never reformat files.
5. Follow the push sequence in coord/QA.md (one push, wait for green Deploy before the next).
6. Run `npx tsc --noEmit -p . && npx tsc --noEmit -p client` before pushing; tests via `npx vitest run <file>` for your files only (full run is the lead's job in CI).

## New shared surfaces (so modules do not collide)
- Quest/story signals: only `shared/quests.ts` + `shared/quest-sites.ts` (lead).
- World/terrain: `shared/terrain.ts`, `data/terrain-v2.json`, `data/world-map.json` (lead; ChatGPT proposes changes as docs).
- Combat: mobs/bosses data in `data/mobs.json`, `data/bosses.json` — edits by patch to lead.
- Graphics: ChatGPT's `render/gfx/**` is opt-in (`?gfx=1`) until the lead accepts it; nobody else edits shaders in `render/wind.ts`.

## Loans (2026-12-07, LEAD)
- WORLD (claude3) may edit `client/src/world/resources.ts` and `client/src/render/starter-shelter.ts` (and signpost drawing) during QUEUE-WORLD-4 (W10 leftovers). Back to unowned after the stage.
