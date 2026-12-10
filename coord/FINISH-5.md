# FINISH-5 — five agents to finish the release (LEAD, 2026-12-10)

Owner (Viktor): "we must finish, we keep floundering". These five packages are the END GAME: each one ends in merged PRs and a PASS/FAIL line in `coord/HANDOFF.md`, not in questions to the owner. They sit on top of `coord/RELEASE-BOARD.md` (claim/landing rules, run commands, rules that never bend) and the W2 packets (`coord/next-agents-20261210-wave2/`). Read both first. Claim with ONE line at the end of `coord/HANDOFF.md`: `date | <name> | CLAIM FIN-n <title>`.

**Hard rules for all five**
- The owner does not verify for you. If you cannot look at it (no Chromium), say BLOCKED in your HANDOFF line and name who can (LEAD session 01AHmGPY has Chromium and will look; ask via a HANDOFF line, do not ask Viktor).
- Merge your own PRs yourself (squash, one at a time, wait for a running Pages deploy). Another session's PR: only if your permissions allow it; if the merge is refused, write `READY TO MERGE #n — verified: <how>` in HANDOFF (it goes to the "tap list" in FIN-1), never work around the refusal.
- Everything visual: look at the 956x440 picture (and 844x390), from more than one side. A counter is not a look.
- ~40 FPS on the hot phone is accepted. No phone benchmark on your own; local counts (`?bench=1&secs=6`) are fine.
- Rules in `CLAUDE.md` never bend (Family/Classic non-violent, no guns, offline invulnerable, family worlds never broken, same building rules for NPC villages, only RU/EN, no real-person photos, new sounds realistic).

---
## FIN-1 — MERGE TRAIN and PR triage (integrator)
Goal: `main` carries everything that is ready, nothing half-baked, and the owner has a short tap list for what you may not merge.
1. `coord/PR-TRIAGE.md`: every open PR (≈40 today) in one table: MERGE NOW / FIX THEN MERGE / PARK / CLOSE-LATER, with one line of reason and who owns it. PARK (do not merge, do not close) = review-only, native/Godot studies (`M37`, `M38`, `NATIVE`, `review/*`, `art/m3*`), private-review PRs; they are not part of the web release. CLOSE-LATER = superseded by a merged PR.
2. Merge train, in this order: PR #1082 (integration candidate of 15 lead PRs; rebase it on current `main`, run its gate, fix, merge); the helper PRs #1179 (rider legs, verified by LEAD), #1183 (rules audit), #1178 (owner briefs, docs), #1185 (horse follow distance), #1190 (story: pin above subtitles + speaker walk-up); the e2e triage PRs #1069 #1072 #1052 #1043 #1024 #1022; then the rest of MERGE NOW. Each: rebase on `origin/main` → tsc ×2 → `npm run check:fast` → its specs → merge → wait for Tests + Pages green. Visual PRs: look at the shot before merging (or find LEAD).
3. At the top of `coord/PR-TRIAGE.md` keep a "Viktor taps these" list (max 10, in order, each with the verification line) for anything you were not allowed to merge.
Done when: PR-TRIAGE merged, the train merged, `main` green (Tests, Pages), open PR count down to PARK + tap list.

## FIN-2 — RED TO GREEN (W2-02 + W2-03)
Goal: zero red in the browser e2e that matters and a green `Nightly live`.
1. `Nightly live` (`.github/workflows/nightly*.yml`, "multiplayer e2e"): `tests/e2e/d1-live.spec.ts` (online `snaps` never > 0 for 120 s; the log says "client or room server did not start" first) and `liveops-ask-bring` en+ru. Find whether it is the room server start step, the client wire (`client/src/wire.ts`, Grok's: hook only) or the test. LIVEOPS claude5 session 2 has open work on this workflow (PR branch `claude/vigilant-allen-zamtdu`): coordinate through HANDOFF, do not duplicate.
2. The 14 specs that fail alone (LEAD sweep, HANDOFF 2026-12-10): `lead-courier` ×2, `lead-dungeon-art`, `lead-coin-gift`, `lead-item-chain` ru, `lead-shop-mentor` ru, `lead-shop-brand` ru, `lead-stable` ×2, `lead-story-subs`, `lead-quest-log`, `lead-craft-lean`, `lead-pc-input` WASD, `lead-no-covered-buttons` "craft open" (flaky). Several already have triage PRs (#1069 #1072 #1052): read them first. For each: root cause = stale spec or real bug; fix the right one; real bugs get a regression assertion.
3. Then run all `tests/e2e/lead-*.spec.ts` (~200 tests, ~45 min) in a git worktree on its own vite port and list what is still red.
Done when: Nightly live green on `main`, the 14 green on 3 consecutive runs, the full lead-* run has 0 red, HANDOFF line with the root causes.

## FIN-3 — VISUAL ACCEPTANCE of the live game (W2-08 + W2-09)
Goal: nothing ugly or broken in the integrated art is left for the owner to find.
1. Build `docs/shots/acceptance/` : for each integrated feature a 956x440 shot (and one at 844x390) from at least two angles, with the off-switch variant beside it (`docs/art/INTEGRATION-INVENTORY.md` lists features and switches: hero body+face (all clothes, man/woman, hair styles, beard), horses (coats, socks, wet, tack, mounted from the side, small/tall), villagers, workshops + forge, bridges, stables/paddocks, trees/grass/habitat, landmarks, UI icons). Helper: `__tf.camAt([eye],[target])` free camera, `__tf.turnHeroAround(true)`, `?world=2`, `tests/e2e/lead-*art*.spec.ts` already take most of these shots.
2. Write what you see in `docs/shots/acceptance/README.md` (one line per feature: OK / defect + what). Fix every defect that is clearly wrong (clipping, floating, wrong scale, hidden by another mesh, hair through a hat, beard on the new face, tool in the wrong hand, arms in the horse) in the owning module (all LEAD modules: `client/src/actors/hero-art-live.ts`, `horse-anatomy-live.ts`, `world/workshop-art-live.ts`, `render/gfx-live.ts`, `render/world2/*-live.ts`); anything in a ChatGPT module you cannot fix → a one-line task in `coord/inbox-chatgpt.md`.
3. Known open: stirrups, short-sleeve hem, villager/hero blink. (Hero beard on the sculpted face: LEAD looked at none/stubble/short/full close-ups on 2026-12-10, fits without clipping; the face PNGs are not committed on purpose: `.gitignore` has `*face*.png`, the no-real-photo guard; re-take with `tests/e2e/lead-hero-face.spec.ts`.)
Done when: the sheet is merged, every defect fixed or filed, HANDOFF line.

## FIN-4 — SAVES, MULTIPLAYER, SERVER SAFETY (W2-05 + W2-02 deploy)
Goal: nothing a family has can be lost or broken by the release.
1. Load saves of older builds (git history of `docs/conformance`, save fixtures in `tests/`, or an export from the live Pages build) into the current build: family world, Classic, Hardcore; migrations keep everything; the SAVE-SAFE-1 snapshot works (`shared/save.ts`, `server/world/room-daily.ts`); the "Restore a family world" workflow dry-run (`.github/workflows/restore-world.yml`) on a throwaway room.
2. Two-phone path with the real room server: create room, join, drop the connection, rejoin (`tests/e2e/d1-live*.spec.ts`, `tests/e2e/liveops-*.spec.ts`); offline player's character stays invulnerable.
3. `deploy-server.yml`: `TF_BUILD_SHA` must be set (Viktor has to add it: put the exact two clicks in `coord/OWNER-GUIDE.md`, do not ask in chat), Cloudflare worker path, health card (`?health`).
4. L3 rules audit (PR #1183) merged and green: Family/Classic cannot kill, no firearms, offline invulnerable, same building rules for NPC villages, quality rules.
Done when: a PASS/FAIL list per line in HANDOFF, all FAIL fixed or assigned, `docs/RULES-AUDIT.md` merged.

## FIN-5 — RELEASE PACKAGE and GO/NO-GO
Goal: Viktor gets one page and a 15-minute phone checklist; the release is a decision, not a project.
1. `docs/RELEASE-NOTES-<version>.md` RU + EN, plain words for the family (what is new: horses, hero look, villages, workshops, forge, bridges, journal icons...), known issues; version shown in the game bumped where it is shown.
2. `coord/OWNER-GUIDE.md` section "Release candidate: 15 minutes on two phones": what to tap, what good looks like, one word per item; include the off-switch table already there.
3. L1 i18n audit + RU sweep (claimed in HANDOFF): merge it, no English under `?lang=ru`.
4. L4 owner decisions (PR #1178): after Viktor answers (4 yes/no questions, see below), implement the "yes" ones that are small and write the rest into the notes as "after release".
5. `docs/RELEASE-CHECKLIST.md`: the final gate with PASS/FAIL per line: tsc ×2, full `npx vitest run`, `npm run check:photos`, T29 smoke, all lead-* e2e, Nightly live, Pages deploy, server deploy, saves (FIN-4), rules (FIN-4), RU sweep, acceptance sheet (FIN-3), PR tap list (FIN-1). The last line is GO / NO-GO with the reasons.
Done when: the checklist is filled by the other FINs' results and merged; the notes and the owner kit are merged.

---
## Messages to paste (one per agent)
FIN-1: «Прочитай `coord/FINISH-5.md`, `coord/RELEASE-BOARD.md` и `CLAUDE.md` в репозитории trail-forge. Ты FIN-1 (merge train и разбор PR). Запиши CLAIM-строку в конец `coord/HANDOFF.md` и делай этапами: PR-TRIAGE.md, потом сливай готовое по порядку. Не жди подтверждений и ничего не проси проверить у Виктора.»
FIN-2: «Прочитай `coord/FINISH-5.md`, `coord/RELEASE-BOARD.md`, `CLAUDE.md`. Ты FIN-2 (красные тесты в зелёные: Nightly live + 14 e2e). CLAIM-строка в `coord/HANDOFF.md`, этапами с PR в main, строка в HANDOFF после каждого. Не жди подтверждений.»
FIN-3: «Прочитай `coord/FINISH-5.md`, `coord/RELEASE-BOARD.md`, `CLAUDE.md`. Ты FIN-3 (визуальная приёмка живой игры: лист скриншотов `docs/shots/acceptance/`, чинишь заметные дефекты). Нужен Chromium; если его нет, напиши BLOCKED в HANDOFF и возьми другой пакет. CLAIM-строка, этапами с PR.»
FIN-4: «Прочитай `coord/FINISH-5.md`, `coord/RELEASE-BOARD.md`, `CLAUDE.md`. Ты FIN-4 (сохранения, мультиплеер, безопасность сервера, правила). CLAIM-строка в `coord/HANDOFF.md`, этапами с PR, PASS/FAIL по каждой строке в HANDOFF.»
FIN-5: «Прочитай `coord/FINISH-5.md`, `coord/RELEASE-BOARD.md`, `CLAUDE.md`. Ты FIN-5 (релизный пакет: заметки RU/EN, чек-лист 15 минут для Виктора, итоговый GO/NO-GO). CLAIM-строка, этапами с PR. Собирай результаты других FIN из HANDOFF.»

## Four yes/no questions for Viktor (from PR #1178, L4 briefs) — LEAD's recommendation in brackets
1. Regional village buildings by ChatGPT, walls from the building's real material, first as `?regionart=1` preview? (yes, after the release candidate is green)
2. PBR material textures for houses? (no for now: phone texture memory is already ~90 MB)
3. Hero age by level 14 → 42? (no: keep the hero an adult; no level cap exists for the "reverse age" half)
4. Enterable interiors? (after the release)
