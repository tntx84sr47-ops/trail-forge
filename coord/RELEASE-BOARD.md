# RELEASE BOARD — work packages to the release (LEAD, 2026-12-10)

Owner (Viktor) will tell each Claude "take package N" (1–5 at first, 6–10 when free). **Read this file, claim, work, land.**
All of it is the owner's order: integrate what ChatGPT made, fix what is red, and get to a release. Nobody waits for confirmation.

## How to claim (so nobody collides)
1. `git fetch origin main && git rebase origin/main` (or merge) and read `CLAUDE.md`, `coord/OWNERSHIP.md`, this file, the last 40 lines of `coord/HANDOFF.md`.
2. Append ONE line at the end of `coord/HANDOFF.md`: `YYYY-MM-DD | <your name/lane> | CLAIM RELEASE-BOARD #N <title>`. HANDOFF merges with `union`, so two claims never conflict. If #N is already CLAIMED there, take the next free one and say so in your line.
3. One writer per file (see "Files" of your package). A file of another package or another lane: only a marked hook line (`// ==== <YOU> begin/end ====`, max 10 lines), exactly as CLAUDE.md says. Hot files: `shared/create-game.ts`, `shared/types.ts`, `shared/index.ts`, `shared/save.ts`, `client/src/main.ts`, `client/src/ui/hud.ts`.
4. Work in stages: each stage = one PR to `main`, small enough to merge the same day, squash-merge. Before merging: `git fetch origin main && git rebase origin/main` → `npx tsc --noEmit -p . && npx tsc --noEmit -p client` → `npm run check:fast` → the specs of your package → `npx vitest run` before the last PR of your package. One merge at a time (wait for a running Pages deploy). After merging, Tests + Pages must go green; red is fixed by you first.
5. After each stage append one line to `coord/HANDOFF.md`: `date | lane | what | tests | how the owner sees it in the game | OSS: | Suggestions: 1–5 ideas`. Update only your own row in `coord/TASKS.md` if you have one.
6. Never claim a visual result you did not see: say "counter only" or "not viewed". 956x440 screenshots go to `docs/shots/`. If Chromium cannot run, report e2e as BLOCKED.

## Rules that never bend (owner decisions, `CLAUDE.md`)
RU and EN only · Family/Classic non-violent, killing only in Hardcore · no guns · offline characters invulnerable · family worlds never auto-deleted or broken by updates · NPC villages/storages/chests follow the player's building rules and materials · no photos of real people · existing sounds stay, any NEW sound must be realistic (ask the owner first) · quality: 75 % Legendary at full mastery, broken gear repairable and never deleted · **no phone benchmarks on your own: the owner asks for one only after a big batch** (local counts via `?bench=1&secs=6` are fine) · ~40 FPS on the hot phone is accepted.

## How to run things here
- Dev server (dies between turns, restart it): `cd client && (nohup setsid npx vite --port 4851 --host 127.0.0.1 > /tmp/vite4851.log 2>&1 &)` and check with `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4851/`.
- One spec: `npx playwright test tests/e2e/<file>.spec.ts --trace off` **from the repo root** (helper `tests/e2e/helpers/touch.ts` `launch(viewport, query)`, env `TF_APP` overrides the URL; test API `window.__tf`; `?world=2` = Moontrail world, `?jac=0` = player view). Do not run two big Playwright runs against one dev server while editing sources (hot reload breaks the page).
- `npm ci` at the root installs `gltf-validator` (the only vitest file that fails to load in a fresh container is `tests/lead-gltf-check.test.ts` until you do).
- Off-switches of everything integrated so far (add to a URL to compare): `?heroart=0 horseart=0 tack=0 perf=0 npcfaces=0 workshopart=0 landmarks=0 grassart=0 air=0 habitat=0 bridgeart=0 crossart=0 trees=glb`. Inventory: `docs/art/INTEGRATION-INVENTORY.md`. Perf record: `docs/perf/DEVICE-2026-12.md`.

## State today (main d85ebad / 2026-12-10)
Tests (4 shards) green · Pages deploy green · `T29 smoke` 6/6 · all LEAD art e2e (`lead-hero-*`, `lead-horse-*`, `lead-bridge-art`, `lead-stable-art`, `lead-forge-art`, `lead-workshop-art`, …) green · iPhone bench d85ebad: camp 41 / forest 39 / village 45 FPS (hot ~40, accepted).
**Red:** (a) `Nightly live` failed on d85ebad in "multiplayer e2e": `d1-live` (online snaps never > 0 for 120 s), `liveops-ask-bring` en+ru (selector timeout) — package 4; (b) 14 red `tests/e2e/lead-*` specs that fail alone, listed per owner in packages 1–3 (checked 2026-12-10 on a clean run; none touches the ChatGPT art modules).

---

## PACKAGE 1 — RU/EN completeness and the RU reds (lane: LEAD-3 / any)
**Goal:** under `?lang=ru` no English leaks anywhere; every key exists in both languages.
**Do:** (1) write `scripts/i18n-audit.mjs` (or extend an existing one): every `t('key')`, `L('ru','en')`, `data/*.json` text, toast/event keys → list keys missing in RU, strings that are English under `ru`; add it to `npm run check:fast`. (2) Fix the RU reds first: `tests/e2e/lead-item-chain.spec.ts` (ru: the chain card shows "Village workshops Sawmill", spec expects "лесопилка": translate the card, `client/src/ui/hud.ts` chain card + `shared/hints.ts`), `lead-courier.spec.ts` en+ru (G-8b: expected "0" got "1" — read the spec, it may be stale or the courier card text), `lead-shop-mentor.spec.ts` ru, `lead-shop-brand.spec.ts` ru. (3) Sweep the whole UI at `?lang=ru` with screenshots 956x440 of: menu, craft, bag, worn, journal, market, exchange, stable, hero editor, start screen; fix every English leftover and every overflowing RU string (RU is ~25 % longer: buttons must not clip).
**Files:** `client/src/i18n/*`, strings inside UI modules (marked hook lines in hot files), `scripts/`, the four specs above.
**Done when:** the audit script reports 0 missing; the four specs green; a screenshot sheet in `docs/shots/ru-sweep/`; HANDOFF line.

## PACKAGE 2 — Story and the world speaks (lane: LEAD-3 STORY-SUBS / WORLD for shared)
**Goal:** the story is told by subtitles and in-world actions (owner idea 18); no overlap with the HUD.
**Do:** (1) red specs `lead-story-subs.spec.ts` (Iva card as subtitles), `lead-quest-log.spec.ts` ("pin topmost": the story scene footer "1/2 Skip" covers the quest pin after chapters are set done — a REAL overlap of the subtitle bar and the pin at 956x440 is possible: measure it, fix it), `t22-quest-ui.spec.ts` (waitForFunction timeout at line 119). (2) D-2 walk-up + hold: when a villager speaks a quest line, they walk up to ~3 m from the hero and stand still while the subtitle plays, then go back to work. Needs a shared sim command (e.g. `npcHold {id, until}` honoured by `shared/villages/sim.ts`; WORLD owns that file: add a marked hook, deterministic, saved-state neutral, no effect on conformance packs `docs/conformance` unless you regenerate them on purpose and say so). `client/src/actors/npc-speaker.ts` already says WHO speaks (`questSpeaker()`), `shared/speaker-spot.ts` WHERE. (3) D-3: the two or three cutscenes that are still dialogue windows → subtitles + a camera move; keep Skip big and finger-friendly.
**Files:** `client/src/ui/quest-ui*`, `client/src/story/*`, `shared/speaker-spot.ts`, `client/src/actors/npc-speaker.ts`, marked hooks in `shared/villages/sim.ts`.
**Done when:** the three specs green, an e2e `lead-speaker-walkup.spec.ts`, shots before/after at 956x440.

## PACKAGE 3 — Craft, stable, items reds (lane: LEAD-2 HORSE-2 / ITEMS)
**Goal:** every red `lead-*` spec of these areas is green or deleted with a reason.
**Do:** `lead-stable.spec.ts` ×2 (the horse stable sheet: `.st-sk.on` count after bond change — read the spec and the sheet), `lead-craft-lean.spec.ts` (camera lean while crafting: 129.9 vs expected > 151.7), `lead-coin-gift.spec.ts` (waitForFunction 30 s), `lead-no-covered-buttons.spec.ts` "craft open" ×4 (FLAKY: `button.cs-goal` clipped; 2 of 3 runs red even without the new profession strip — make the sheet settle/scroll so the pin button is always inside the viewport at 956x440 and 844x390), `lead-pc-input.spec.ts` "WASD walks, Shift sprints faster" (2.24 m vs > 3 in a software-GL run: decide if the spec is time-based and fix the measurement), `lead-dungeon-art.spec.ts` (ART-INT-6: "dungeon art on": counter 0 > 0).
**Files:** `client/src/ui/hud.ts` craft sheet (hook lines only), `client/src/ui/panels/*stable*`, `tests/e2e/*`, `client/src/camera/*`.
**Done when:** all of the above green on 3 consecutive runs; HANDOFF line with the root cause of each (stale spec vs real bug).

## PACKAGE 4 — RELEASE CANDIDATE GATE (lane: LEAD / LIVEOPS)
**Goal:** a release candidate that the owner can put on both phones with a clear yes/no list.
**Do:** (1) fix `Nightly live` → "multiplayer e2e": `tests/e2e/d1-live.spec.ts` (create room + online reconnect: `__tf.online.stats.snaps` never > 0 within 120 s; the workflow log says "client or room server did not start" first — check `.github/workflows/nightly.yml`, `server/world/*`, the room-server start step) and `liveops-ask-bring.spec.ts` en+ru. Find out if it is the server, the client wire (`client/src/wire.ts` is Grok's) or the test; fix or hand over with proof. (2) Run the full local gate once: `npm ci`, `npx vitest run` (all 1255 files, incl. `lead-gltf-check`), `npm run check:photos`, `npx tsc` ×2, the whole `tests/e2e/t29-smoke.spec.ts`, then ALL `tests/e2e/lead-*.spec.ts` (≈200 tests, ~45 min; use a separate git worktree + a second vite port so editing does not disturb it) and list reds by owner. (3) Save safety: load saves made by older builds (take them from git history of `docs/conformance` / the save fixtures in `tests/`, or export one from the live Pages build) in the current build (family world, Classic, Hardcore) — nothing lost, `SAVE-SAFE-1` snapshot works (`shared/save.ts`, `server/world/room-daily.ts`), restore workflow dry-run (`.github/workflows/restore-world.yml`). (4) Version/changelog: write `docs/RELEASE-NOTES-<version>.md` (RU + EN, plain words for the family), bump the version where the game shows it, make sure `TF_BUILD_SHA` is set in `deploy-server.yml` (Viktor must add the secret/var: say so). (5) A phone checklist for the owner: `coord/OWNER-GUIDE.md` section "Release candidate: 15 minutes on two phones" (what to tap, what good looks like, one word per item).
**Files:** `.github/workflows/*`, `docs/RELEASE-NOTES-*.md`, `coord/OWNER-GUIDE.md`, `scripts/`, tests.
**Done when:** Nightly live green on main, the gate list in HANDOFF with pass/fail per line, release notes + owner checklist merged.

## PACKAGE 5 — Rules audit (lane: any, read-mostly)
**Goal:** prove the owner's non-negotiable rules still hold after hundreds of PRs.
**Do:** automated checks + a written report: (a) Family and Classic: no way to kill (mobs "calm/capture/defeat" only), including the bow/sling/net, horses, NPCs, bosses; Hardcore adults only (`ADULT_AGE` = 16); (b) no firearm/gunpowder anywhere (grep data, items, recipes, sounds, art ids, i18n, `docs/`): list hits and fix; (c) offline players' characters are invulnerable (shared/combat + room sim); (d) NPC villages/storages/chests obey the same building rules/materials as the player's; quest locations take damage but have very high durability; (e) `npm run check:photos` and a grep for real-person images; (f) every sound added in the last 30 days is realistic and listed (`client/src/audio/**`, `docs/`); (g) item quality: 75 % Legendary at full mastery, broken gear repairable (`shared/quality.ts`, `shared/repair.ts`). Turn each rule into a vitest (`tests/rules-*.test.ts`) that fails loudly, so it guards future PRs.
**Files:** new `tests/rules-*.test.ts`, `docs/RULES-AUDIT.md`; fixes in the owning lane's files only as marked hooks, otherwise a TASK entry to that lane.
**Done when:** the report with PASS/FAIL per rule, the rule tests merged and green, every FAIL fixed or assigned.

---
## Extra packages (take when 1–5 are taken)

## PACKAGE 6 — Hero art follow-ups (lane: ART-11 / ChatGPT with a Claude helping)
Today: sculpted face + hair for every look and the body pilot for every look are live (`client/src/actors/hero-art-live.ts`, `?heroart=0`). Open: beard in the sculpt (today the legacy beard sits on the new face: check a full-beard close-up, fix fit or sculpt it), blink/gaze (`render/gfx/hero-facial-performance.ts` for the sculpted face), neck/shoulder seam, short-sleeve hem geometry (today only a colour cut in `hero-fullbody-model.ts`), sneaker/sandal sculpts, hair channel for `secondary-motion` once the sculpted hair has a pivot, hero-age-art (OWNER DECISION needed: age by level — ask Viktor first). Files: `client/src/render/gfx/hero-*`, `anatomy-*`, `client/src/actors/hero-art-live.ts`.

## PACKAGE 7 — Memory and the one untested perf lever (lane: LEAD / WORLD)
Phone tex memory crept 78 → 90 MB, tris 700–850k, GPU-bound. Local-only work: (a) find who holds the textures (`__tf` stats / `renderer.info.memory`, `docs/perf/`), dispose leaks (anatomy materials, face group, horse remounts), (b) merge the sculpted face group (8 meshes, surface-map materials) into one batchable material like `actors/horse-anatomy-live.ts` did for the horse, (c) per-tier shadow-caster cull for small foliage in the forest (the one lever never measured; A/B by counters `?bench=1&secs=6` locally, phone only when the owner asks). Files: `client/src/render/*`, `client/src/actors/hero-art-live.ts`, `render/world2/rig-batch.ts` (WORLD: hook only).

## PACKAGE 8 — Decisions package for the owner (lane: any; no code before the answer)
Prepare a one-page decision brief each (RU, 10 lines, screenshots) and ask Viktor: (a) regional village buildings by ChatGPT (`render/gfx/regional-village-buildings.ts`, 6 kinds × 5 regions) — they would replace the GLB/cottage village houses; the rule "NPC villages follow the player's materials" means the art must read the building's real `material`; propose how; build an opt-in `?regionart=1` preview first; (b) `surface-art.ts` PBR material tiles for houses (texture memory +); (c) hero age by level (`hero-age-art.ts`, "age 14 at level 1 → peak at 42"); (d) interiors (`interior-art-view.ts`: no enterable interior exists in the game; sketch a seat: door → one-room interior scene). Output: `docs/decisions/OWNER-BRIEF-<date>.md` + a short RU message to paste to Viktor.

## PACKAGE 9 — Horse and riding polish (lane: LEAD-2 HORSE-2; LEAD session 01AHmGPY takes it unless claimed)
Live: anatomical horse with knees, socks, wet coat in rain, tack art on it. Open: rider seat and stirrups on the new body (shot `docs/shots/lead-ride-stand-956x440.png`: hero sits high), gallop gait with hoof lift (ChatGPT `horse-motion`, `equine-gait-blend`), shake-off when rain stops, mud on legs, `horse-finish` grooming hair rig, foals scale, pack horses of travellers with socks/coats. Files: `client/src/actors/horse-anatomy-live.ts`, `fauna.ts` (hooks), `render/world2/horse-coat.ts` (WORLD: hook only).

## PACKAGE 10 — Villagers alive (lane: WORLD npc-life + LEAD)
Villagers are animated by `client/src/actors/npc-life.ts` groups, not `Poser`, so ChatGPT's idle/gait layers (`render/gfx/npc-performance-visual.ts`, `human-gait-performance.ts`) are not on them. Add the same additive layer in npc-life (breath, lean, talk nod when `questSpeaker()` is them), blink on the face art (`actors/npc-face-live.ts`), and make Adam/Jacqueline carry the layer on the software-GL compact rigs too. Files: `client/src/actors/npc-life.ts`, `npc-look.ts` (marked hooks), `npc-face-live.ts`.

---
## Message for each Claude (the owner pastes it)
«Прочитай `coord/RELEASE-BOARD.md` в репозитории trail-forge. Возьми пакет №N (напиши CLAIM-строку в конец `coord/HANDOFF.md`), работай этапами: каждый этап = PR в main, squash-merge, строка в HANDOFF с `Suggestions:`. Не жди подтверждений. Правила проекта в `CLAUDE.md`. Если пакет уже занят — возьми следующий свободный.»

## Who has what (update by appending CLAIM lines in HANDOFF, not here)
LEAD (session 01AHmGPY): packages 9, 7(b) and 10 unless claimed; keeps integrating ChatGPT work, answers owner, merges the RC with package 4.
