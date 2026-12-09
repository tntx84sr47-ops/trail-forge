# Trail Frontier — rules for Claude Code

Family mobile game (father, 9-year-old daughter, toddler) in the style of Rust + ArcheAge. Live: https://tntx84sr47-ops.github.io/trail-forge/game/ . Repo tntx84sr47-ops/trail-forge, default branch `main`. Owner: Viktor. Target device: iPhone 17 Pro Max; test viewport 956x440, touch.

## Layout
- `shared/` — game logic (TypeScript), `createGame` in `shared/create-game.ts`, used by client AND server.
- `client/` — Vite + Three.js client (own package.json). `server/world/` — Node WS room server; `server/cf/` — Cloudflare.
- `data/*.json` — content (items, mobs, bosses, quests, world-map, story).
- `index.html` (15 MB), `legacy/`, `handoff/`, `handoff.zip` — legacy/reference. Do not edit.
- Coordination: `coord/README.md`, `coord/OWNERSHIP.md`, `coord/QA.md`, `coord/TASKS.md`, `coord/HANDOFF.md`, `coord/inbox-*.md`.

## Design rules (owner decisions, non-negotiable)
- UI languages: RU and EN only.
- Family and Classic modes are non-violent (calm / capture / defeat). Killing only in Hardcore (adults). No gunpowder or firearms anywhere: melee, bows, crossbows only.
- Offline players' characters are invulnerable. Family worlds are never auto-deleted or broken by updates.
- NPC villages, storages and chests follow the same building rules and materials as players; quest locations take damage but have very high durability.
- No photos of real people in the repo (`npm run check:photos`).
- Existing sounds stay; any NEW sound must be realistic.
- Item quality: 75% Legendary at full mastery (owner decision); broken gear is always repairable, never deleted.

## Setup and checks
```
npm ci && npm --prefix client ci
npx tsc --noEmit -p . && npx tsc --noEmit -p client
npx vitest run            # full run, must be green
npm run check:photos
cd client && npm run dev  # :4851, then: npx playwright test tests/e2e/<file>.spec.ts
```
- Root tests must not import client files that import `three` (CI installs only root deps).
- If Playwright/Chromium cannot be installed, report e2e as BLOCKED. Never claim a visual result you did not see.
- CI (Tests, Pages deploy) runs only on `main`. Branches are verified locally.

## Parallel lanes (one writer per file)
| Lane | Branch | Owns |
|---|---|---|
| WORLD (claude3) | claude/world-v2 | shared/terrain.ts, lake-profile.ts, shared/world/**, world2-spawn.ts, quest-sites.ts, travel.ts, villages/seed.ts (positions), data/world-map.json, terrain-v2.json, client/src/render/terrain.ts, render/world2/**, shared/physics/**, client/src/physics/**, godot/**, actors/grounding.ts, ui/panels/map-*.ts |
| ITEMS (claude4) | claude/items-progression | shared/quality.ts, inventory.ts, craft.ts, weight.ts, gather.ts, balance.ts, skills.ts, economy.ts, market.ts, container.ts, repair.ts, progression.ts, migrate/items-*, data/items, gear, recipes, balance, economy .json, client/src/ui/e1-ui.ts, ui/panels/items-*, repair-* |
| COMBAT (claude5) | claude/combat-b1 | shared/combat/**, data/mobs, bosses, arenas .json, client/src/combat/**, server/world/room-sim.ts, server/world/wire.ts |
| Grok/Cursor | direct | client/src/wire.ts, client/src/audio/**, client/src/start/**, existing ui/panels it created, e2e/perf tooling |
| ChatGPT (patches) | review/* | art, docs/art, docs/world, docs/story, data/story/**, client/src/render/gfx/**, client/src/mobs/** |

Hot files (`shared/create-game.ts`, `shared/types.ts`, `shared/index.ts`, `shared/save.ts`, `client/src/main.ts`, `client/src/ui/hud.ts`): logic goes in your own new module; in hot files add only hook lines inside your block `// ==== <LANE> begin/end ====`, max 10 lines per stage, listed in the PR. Never reformat, re-indent or reorder imports.

## Open-source first (owner decision 2026-12-06)
Before building any system, scan GitHub/npm/CC0 for a proven solution and adopt it behind a thin adapter; record every candidate in `docs/oss/REGISTRY.md`. Licence allowlist, size and offline rules: `docs/OPEN-SOURCE-FIRST.md`. New dependencies = their own PR.

## Workflow
1. Work in stages; each stage = one PR to main, small enough to merge the same day. Do the whole queue without waiting for confirmation.
2. Quick loop (LEAD, 2026-12-09): `npm run check:fast` (~40 s: tsc root+client, photo guard, e2e spec list, vitest files that directly import what you changed). It does not replace the full `npx vitest run` below. `.gitattributes` makes `coord/HANDOFF.md`, `coord/inbox-*.md` and `docs/oss/REGISTRY.md` merge with `union`, so a local rebase takes both sides of an appended line by itself (GitHub's own merge ignores it: rebase right before merging).
2. Merge checklist: `git fetch origin main && git rebase origin/main` → full checks above → e2e for your lane + `tests/e2e/t29-smoke.spec.ts` → 956x440 screenshots in `docs/shots/` → squash-merge the PR (if the API refuses, leave the PR green and write "READY TO MERGE #n" in HANDOFF; Viktor merges from his phone).
3. One merge at a time: if a Pages deploy is running on main, wait; after merging, the Pages deploy and Tests must go green, and red is fixed by you before anything else. Never `--force` push to main.
4. After each serious stage (owner rule 2026-12-06): do a short open-source review for what that stage touched (GitHub/npm/CC0, licence allowlist), add every candidate to `docs/oss/REGISTRY.md` (date | lane | area | project | licence | size | ADOPT/PILOT/READ/REJECT | note) and put the verdict in your HANDOFF line (`OSS:`). Then take the next task of your queue at once, without waiting, until the limit.
5. After each stage: one line at the END of `coord/HANDOFF.md` (append-only): date | lane | what | tests | how the owner sees it in the game | `Suggestions:` 1–5 ideas. Update only your own row in `coord/TASKS.md`.
6. Do not invent facts about the repo: read the code/docs; if unsure, say so in the PR.
