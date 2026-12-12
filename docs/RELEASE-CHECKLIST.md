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
| 6 | T29 smoke | PASS | all 6 T29 tests green in sweep 4 (main `dc9a9b0`, emulated 956x440) |
| 7 | all `lead-*` e2e + `g150` + T29 + h3-overlap + g147 | PASS | sweep 4 on main `dc9a9b0` (after the Agent01 intake, both Agent07 snapshots, the HUD changes), 249 tests: 247 passed; the 2 reds are flakes, not regressions: `lead-coin-gift` (passes alone) and `lead-device-bench` (software-GL first frame 2.4-2.6 s rounds the 1 % low to 0 — identical on the commit before; spec now accepts 0). Emulation only (SwiftShader, 956x440), not a phone |
| 8 | Nightly live (two-phone, real room server) | PASS | Nightly live success on `83bd00b` (run 48701975991); `d1-live` 3/3 and `lead-coin-gift` 1/1 locally against a freshly built `server/dist/tf2.mjs` (a stale dist from 12-07 made `lead-coin-gift` red — rebuild with `npm run build:server` before the 2-phone specs) |
| 9 | Pages deploy | PASS (but see 14) | Deploy success on `86567f5`; every push to main publishes publicly |
| 10 | Server deploy (`deploy-server.yml`, `TF_BUILD_SHA`) | PASS | LIVEOPS 2026-12-12 BUILD-ID (#1428): no owner secret needed — the deploy passes `--var TF_BUILD_SHA:${GITHUB_SHA}` and the worker hands it to SAVE-SAFE-1 (before: always `sv4`, so no copy on a deploy). Live proof: deploy run 48956831369 of `32d93d6` → `/health` `"saveBuild":"32d93d6c18c2"`, `hubCommit 32d93d6`; deploys run on every server/shared push and are green; `npm run build-id:proof` (A→B copy, restart = no copy); `docs/liveops/BUILD-ID.md`; health card `?health` exists |
| 11 | Saves — older builds load | PASS | `tests/lead-old-build-saves.test.ts`, 15 checks, builds of 12-06 / 12-08 / 12-10, worlds v1 and v2 (`docs/FIN4-SAVES.md`) |
| 12 | Saves — restore workflow dry-run | PASS (dry-run) | LIVEOPS 2026-12-11: `npm run restore:dry-run` runs the workflow's own shell step against the real worker code in local workerd: list → h0 + day, restore refused while a player is in (`room_busy`), restore h0 + day OK, the rejoining hero is back at the copy's spot, the replaced world kept as `simprev:*`; 3 × PASS. Details `docs/liveops/RESTORE-DRY-RUN.md`. A run on the LIVE server stays an owner choice (it uploads a new ADMIN_TOKEN = server restart) |
| 13 | Rules audit (L3, PR #1183) | OWNER | PR #1183 is READY (tsc clean, 9 files / 78 tests) but my API merge was refused: Viktor taps "Merge" |
| 14 | Public release gate (PR #337) | OWNER | decision 2026-12-06 "no public deploy before approval" is not implemented: `pages.yml` still deploys on every push; fix = PR #337 (2 lines) — Viktor taps "Merge" or lets LEAD edit `pages.yml` |
| 15 | Acceptance sheet (FIN-3) | PASS (2 defects filed) | `docs/shots/acceptance/README.md`, 9 frames from `tests/e2e/lead-acceptance.spec.ts`, every frame viewed: 7 OK; fixed: rider held an axe out in front of the horse; filed: Woman option changes face/hair only (no own body), ferry boat moored through the jetty deck (legacy too, WORLD). Emulation only |
| 16 | PR tap list (FIN-1) | OWNER | #337, #1179 (rider legs), #1183, #1185 (horse trails) verified READY by LEAD; `coord/PR-TRIAGE.md` has the rest; #1082 needs a rebase (100 commits behind) |
| 17 | Owner 15-minute phone check | OWNER | `coord/OWNER-GUIDE.md` → "Релиз-кандидат: 15 минут на двух телефонах" |
| 18 | Release notes RU + EN | DRAFT | `docs/RELEASE-NOTES-1.4.0.md` |

## GO / NO-GO
**NO-GO today.** Reasons: lines 13, 14, 16, 17 need Viktor (line 10 PASS since 2026-12-12, LIVEOPS BUILD-ID) (line 12 dry-run PASS since 2026-12-11, LIVEOPS). Nothing found so far is a blocker in the game itself.
Becomes **GO** when: Viktor merged #337 (so "release" is one deliberate tap), Viktor's 15-minute check says "ок", and every PASS above is re-run on the final commit.
