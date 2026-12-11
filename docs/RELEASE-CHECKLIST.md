# Release checklist — final gate (1.4.0 candidate)

Filled by LEAD on 2026-12-11 from runs I did myself or CI results I read; `PENDING` = nobody has run it yet, `OWNER` = needs Viktor.
Candidate commit: whatever `main` is when the last line is filled (today: see `git log origin/main -1`). Re-run every line on the final commit before GO.

| # | Line | Result | Evidence / what is missing |
|---|---|---|---|
| 1 | `npx tsc --noEmit -p .` | PASS | `npm run check:fast` on every PR of 2026-12-11; CI Tests success on `86567f5` |
| 2 | `npx tsc --noEmit -p client` | PASS | same |
| 3 | full `npx vitest run` | PASS | CI Tests success on `86567f5` (the full run is CI's; locally I run `check:fast` subsets) |
| 4 | `npm run check:photos` | PASS | inside `check:fast` |
| 5 | `npm run check:i18n` (RU sweep gate) | PASS | "i18n audit OK" 2026-12-11; L1 stage 3 made it a CI step |
| 6 | T29 smoke | PENDING | included in the e2e sweep below |
| 7 | all `lead-*` e2e + `g150` | PENDING | sweep 3 on main `9385d76` started 2026-12-11 03:10 UTC (log `/tmp/sweep3.log` of the LEAD session). Sweep 2 (e1dca4bf): 203/220; since fixed: 5 RU shop/village specs, g150, lead-g3-perf-budget, lead-stable, lead-item-chain, lead-pc-input WASD, lead-courier, lead-cutscene-scenes. `lead-craft-lean` still red alone (hero px 145→130, camera lean does not grow) — assigned FIN-2, not fixed |
| 8 | Nightly live (two-phone, real room server) | PASS | Nightly live success on `83bd00b` (run 48701975991); `d1-live` 3/3 and `lead-coin-gift` 1/1 locally against a freshly built `server/dist/tf2.mjs` (a stale dist from 12-07 made `lead-coin-gift` red — rebuild with `npm run build:server` before the 2-phone specs) |
| 9 | Pages deploy | PASS (but see 14) | Deploy success on `86567f5`; every push to main publishes publicly |
| 10 | Server deploy (`deploy-server.yml`, `TF_BUILD_SHA`) | OWNER / PENDING | Viktor adds the `TF_BUILD_SHA` secret; nobody has run the deploy; health card `?health` exists (LIVEOPS) |
| 11 | Saves — older builds load | PASS | `tests/lead-old-build-saves.test.ts`, 15 checks, builds of 12-06 / 12-08 / 12-10, worlds v1 and v2 (`docs/FIN4-SAVES.md`) |
| 12 | Saves — restore workflow dry-run | PENDING | `.github/workflows/restore-world.yml` on a throwaway room, `action=list` |
| 13 | Rules audit (L3, PR #1183) | OWNER | PR #1183 is READY (tsc clean, 9 files / 78 tests) but my API merge was refused: Viktor taps "Merge" |
| 14 | Public release gate (PR #337) | OWNER | decision 2026-12-06 "no public deploy before approval" is not implemented: `pages.yml` still deploys on every push; fix = PR #337 (2 lines) — Viktor taps "Merge" or lets LEAD edit `pages.yml` |
| 15 | Acceptance sheet (FIN-3) | PENDING | `docs/shots/acceptance/README.md` not written; open known: stirrups, short-sleeve hem, blink |
| 16 | PR tap list (FIN-1) | OWNER | #337, #1179 (rider legs), #1183, #1185 (horse trails) verified READY by LEAD; `coord/PR-TRIAGE.md` has the rest; #1082 needs a rebase (100 commits behind) |
| 17 | Owner 15-minute phone check | OWNER | `coord/OWNER-GUIDE.md` → "Релиз-кандидат: 15 минут на двух телефонах" |
| 18 | Release notes RU + EN | DRAFT | `docs/RELEASE-NOTES-1.4.0.md` |

## GO / NO-GO
**NO-GO today.** Reasons: lines 7 (sweep still running), 12, 15 are not run; lines 10, 13, 14, 16, 17 need Viktor. Nothing found so far is a blocker in the game itself.
Becomes **GO** when: sweep green (or each red filed with an owner), line 12 PASS, acceptance sheet written, Viktor merged #337 (so "release" is one deliberate tap), Viktor's 15-minute check says "ок", and every PASS above is re-run on the final commit.
