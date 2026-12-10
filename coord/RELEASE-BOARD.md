# RELEASE BOARD — LEAD addendum to W2 (2026-12-10)

**Numbering:** `coord/next-agents-20261210-wave2/01..10.md` (W2, PR #1081) is the owner's main plan for new chats 1–10. **Use W2 for everything it covers.** This file only adds (a) the facts LEAD knows today, (b) the packages W2 does not have: **L1–L6**, and (c) the common claim/landing rules. If a W2 packet and an L package overlap, W2 wins and L says so.

Owner order: integrate what ChatGPT made, fix what is red, get to a release; nobody waits for confirmation.

## What W2 already covers (do not duplicate; take the W2 packet)
| Area | W2 packet |
|---|---|
| Red `Nightly live` (multiplayer e2e: `d1-live`, `liveops-ask-bring`), safe publish | W2-02 NIGHTLY-RELEASE |
| Integration candidate build (PR #1082 "15 ready lead PRs"), execution environment | W2-01 EXEC-INTEGRATION |
| Red browser e2e, combat, quests, **localization** (RU reds: `lead-item-chain` ru, `lead-courier`, `lead-shop-mentor/brand` ru; see PRs #1069 #1072) | W2-03 E2E-COMBAT-UX |
| Phone/Mac performance, memory, visual stability | W2-04 DEVICE-PERF |
| Saves, restore, network transactions, re-entry | W2-05 SAVE-SERVER-ACCEPT |
| Phone controls, multitouch, HUD, QA tools | W2-06 INPUT-LIVE |
| First hour, gather–craft–sell, economy | W2-07 ECON-FIRST-HOUR |
| Live hero, equipment, animation, art acceptance | W2-08 HERO-LIVE-QUALITY |
| Beautiful live scene, settlement, regional lanterns | W2-09 GOLDEN-WORLD |
| Godot native gates | W2-10 NATIVE-REAL-GATE |

## How to claim (so nobody collides)
1. `git fetch origin main && git rebase origin/main`; read `CLAUDE.md`, `coord/OWNERSHIP.md`, your packet, the last 40 lines of `coord/HANDOFF.md`.
2. Append ONE line at the end of `coord/HANDOFF.md`: `YYYY-MM-DD | <name/lane> | CLAIM <W2-nn | L-n> <title>` (HANDOFF merges with `union`; two claims never conflict; if taken, take the next free one and say so).
3. One writer per file; another lane's file only through a marked hook (`// ==== <YOU> begin/end ====`, max 10 lines). Hot files: `shared/create-game.ts`, `shared/types.ts`, `shared/index.ts`, `shared/save.ts`, `client/src/main.ts`, `client/src/ui/hud.ts`.
4. Stages: each = one PR to `main`, merged the same day, squash. Before merging: rebase on `origin/main` → `npx tsc --noEmit -p . && npx tsc --noEmit -p client` → `npm run check:fast` → your specs → `npx vitest run` before your last PR. One merge at a time (wait for a running Pages deploy); after merging Tests + Pages must go green, red is yours first.
5. After each stage append one HANDOFF line: `date | lane | what | tests | how the owner sees it | OSS: | Suggestions: 1–5`.
6. Never claim a visual result you did not see ("counter only" / "not viewed"). 956x440 screenshots to `docs/shots/`. Chromium blocked → report e2e as BLOCKED. LEAD lesson of today: a green test that only counts something is not "it looks right" — I wrote "hero in the saddle, no errors" over a shot where the rider sat inside the horse; look at the picture, from the side.

## Rules that never bend (owner, `CLAUDE.md`)
RU and EN only · Family/Classic non-violent, killing only in Hardcore · no guns · offline characters invulnerable · family worlds never auto-deleted or broken by updates · NPC villages/storages/chests follow the player's building rules and materials · no real-person photos · existing sounds stay, a NEW sound must be realistic (ask the owner) · 75 % Legendary at full mastery, broken gear repairable, never deleted · **no phone benchmark on your own: the owner asks after a big batch** (local counts `?bench=1&secs=6` are fine); ~40 FPS hot is accepted.

## How to run things here
- Dev server dies between turns: `cd client && (nohup setsid npx vite --port 4851 --host 127.0.0.1 > /tmp/vite4851.log 2>&1 &)`; check `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4851/`.
- One spec, from the repo root: `npx playwright test tests/e2e/<file>.spec.ts --trace off` (`tests/e2e/helpers/touch.ts` `launch(viewport, query)`, env `TF_APP` overrides the URL, test API `window.__tf` incl. `camAt([eye],[target])` free camera and `turnHeroAround(true)`; `?world=2` = Moontrail, `?jac=0` = player view). Do not edit sources while a big Playwright run uses the same dev server (hot reload breaks pages): use a git worktree + a second vite port.
- CPU profile of a scenario: `tests/e2e/tools-cpu-profile.spec.ts` (edit the scenario, grep `PROF`). LEAD result 2026-12-10 (village + horse): JS ≈ 10 ms/frame, no hotspot (HUD DOM reads/writes ≈ 3 ms: `renderPin`, `renderPresence`, `getBoundingClientRect`, toast `innerText`), the rest is native render time: the game is GPU-bound.
- `npm ci` at the root installs `gltf-validator` (the only vitest file that fails to load in a fresh container is `tests/lead-gltf-check.test.ts` until then).
- Off-switches of everything LEAD integrated (add to a URL to compare): `?heroart=0 horseart=0 tack=0 perf=0 npcfaces=0 workshopart=0 landmarks=0 grassart=0 air=0 habitat=0 bridgeart=0 crossart=0 trees=glb`. Inventory `docs/art/INTEGRATION-INVENTORY.md`; perf record `docs/perf/DEVICE-2026-12.md` (d85ebad: camp 41 / forest 39 / village 45 FPS on the phone).

## Known facts today (main d85ebad, 2026-12-10)
Tests (4 shards) green · Pages green · `T29 smoke` 6/6 · all LEAD art e2e green. **Red:** `Nightly live` → "multiplayer e2e" (`d1-live`: `__tf.online.stats.snaps` never > 0 in 120 s, preceded by "client or room server did not start" in the log; `liveops-ask-bring` en+ru: selector timeout) → W2-02. 14 red `tests/e2e/lead-*` specs when run alone (LEAD sweep): `lead-courier` ×2, `lead-dungeon-art`, `lead-coin-gift`, `lead-item-chain` ru, `lead-shop-mentor` ru, `lead-shop-brand` ru, `lead-stable` ×2, `lead-story-subs`, `lead-quest-log` ("pin topmost": the story footer "1/2 Skip" covers the quest pin), `lead-craft-lean`, `lead-pc-input` WASD, `lead-no-covered-buttons` "craft open" (flaky) → W2-03 and L2.

---
## L1 — i18n audit script (extra to W2-03)
`scripts/i18n-audit.mjs`: every `t('key')`, `L('ru','en')`, `data/*.json` text, toast/event key → missing RU keys and English strings under `?lang=ru`; wire it into `npm run check:fast`. Then a 956x440 RU screenshot sweep (menu, craft, bag, worn, journal, market, exchange, stable, hero editor, start screen) in `docs/shots/ru-sweep/`; fix leftovers and overflowing RU strings (RU is ~25 % longer: no clipped buttons). Files: `scripts/`, `client/src/i18n/*`, strings in UI modules via marked hooks. Done: audit reports 0 missing, sweep sheet merged.

## L2 — Story speaks in the world (lane STORY-SUBS / WORLD for shared)
Owner idea 18: the story is subtitles + in-world actions. (1) Real overlap check: the subtitle bar vs the quest pin at 956x440 (`lead-quest-log`, `t22-quest-ui` line 119, `lead-story-subs` Iva card). (2) D-2 walk-up + hold: the villager who speaks a quest line walks up to ~3 m and stands still while the subtitle plays, then returns to work. Needs a shared sim command (e.g. `npcHold {id, until}`) honoured by `shared/villages/sim.ts` (WORLD file: marked hook; deterministic; do not change `docs/conformance` unless regenerated on purpose and said so). WHO speaks: `client/src/actors/npc-speaker.ts` `questSpeaker()`; WHERE: `shared/speaker-spot.ts`. (3) the 2–3 cutscenes that are still dialogue windows → subtitles + camera move, Skip big. Done: the three red specs green + `lead-speaker-walkup.spec.ts` + before/after shots.

## L3 — Rules audit (read-mostly; no W2 packet has it)
Prove the owner's rules after hundreds of PRs, turn each into a vitest (`tests/rules-*.test.ts`) that fails loudly: Family/Classic have no way to kill (bow/sling/net, horses, NPCs, bosses), Hardcore adults only (`ADULT_AGE` 16); no firearm/gunpowder anywhere (data, items, recipes, sounds, art ids, i18n, docs); offline characters invulnerable; NPC villages/storages/chests obey the player's building rules/materials and quest locations are very durable; `npm run check:photos` + grep for real-person images; every sound added in the last 30 days is realistic and listed; 75 % Legendary at full mastery, broken gear repairable (`shared/quality.ts`, `shared/repair.ts`). Output `docs/RULES-AUDIT.md` with PASS/FAIL per rule; every FAIL fixed or assigned to its lane.

## L4 — Decision briefs for the owner (no code before his answer)
One page each in RU (≤ 10 lines + screenshots) in `docs/decisions/OWNER-BRIEF-<date>.md`, and a short RU message to paste to Viktor: (a) regional village buildings by ChatGPT (`render/gfx/regional-village-buildings.ts`, 6 kinds × 5 regions) vs the rule "NPC villages follow the player's materials": propose reading the building's real `material`; build an opt-in `?regionart=1` preview; (b) `surface-art.ts` PBR tiles for houses (texture memory is 90 MB on the phone); (c) hero age by level (`hero-age-art.ts`: age 14 at level 1 → peak at 42); (d) interiors (`interior-art-view.ts`: the game has no enterable interior; sketch a seat: door → one-room scene).

## L5 — Horse and riding polish (LEAD session 01AHmGPY takes it unless claimed)
Live: anatomical horse with knees, socks, wet coat, tack art; rider now lifted onto the saddle (`FaunaView.riderLift`). Open: stirrups/foot placement and a seated pose with legs lower along the flank, a big and a small horse and a foal, gallop gait with hoof lift (`horse-motion`, `equine-gait-blend`), shake-off after rain, mud on legs, `horse-finish` grooming hair, traveller pack horses with coats/socks. Files: `client/src/actors/horse-anatomy-live.ts`, `fauna.ts` hooks, `render/world2/horse-coat.ts` (WORLD: hook only).

## L6 — Villagers alive (LEAD / WORLD npc-life)
Villagers are animated by `client/src/actors/npc-life.ts` groups, not `Poser`, so ChatGPT's idle/gait layers (`render/gfx/npc-performance-visual.ts`, `human-gait-performance.ts`) are not on them. Add the same additive layer there, a talk nod when `questSpeaker()` is them, blink on the face art (`actors/npc-face-live.ts`), and the layer on the software-GL compact rigs of Adam/Jacqueline. Files: `client/src/actors/npc-life.ts`, `npc-look.ts` (marked hooks), `npc-face-live.ts`.

---
## Message the owner can paste to a Claude
«Прочитай `coord/RELEASE-BOARD.md` и свой пакет `coord/next-agents-20261210-wave2/NN.md` в репозитории trail-forge. Возьми пакет (W2-NN или L-N), напиши CLAIM-строку в конец `coord/HANDOFF.md`, работай этапами: каждый этап = PR в main, squash-merge, строка в HANDOFF с `Suggestions:`. Не жди подтверждений. Правила в `CLAUDE.md`. Если пакет занят — следующий свободный.»

LEAD (session 01AHmGPY) holds L5 and L6 and keeps integrating ChatGPT work; claims go as CLAIM lines in HANDOFF, not here.
