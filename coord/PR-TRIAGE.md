# PR-TRIAGE — every open PR, one decision each (LEAD, 2026-12-10)

92 open PRs on 2026-12-10 (51 `art/*`, 15 `lead/*`, 11 `review/*`, 4 `claude/*`, 3 `coord/*`, 2 `qa/*`, 2 `claude-b/*`, 2 `chatgpt/*`, 1 `integration/*`, 1 `codex/*`). Mergeable state is "unknown" for almost all (GitHub computes it lazily): FIN-1 rebases each on `origin/main` before merging.
Decision words: **TAP** (Viktor must tap or permit: release control / another session's PR) · **MERGE** (ready after rebase + gate) · **FIX** (needs work first, see line) · **COVERED** (inside another PR, close after it merges) · **PARK** (do not merge, do not close: not part of the web release) · **CLOSE-LATER** (superseded).

## 1. RELEASE CONTROL — the owner's decision from 2026-12-06 was never implemented
`coord/QA.md` (OWNER DECISION 2026-12-06) and issue #181 say: no public deployment until the owner approves; LEAD prevents automatic public Pages deployments without disabling CI. `.github/workflows/pages.yml` still deploys the PUBLIC site on EVERY push to `main`: every merge of every lane reaches the family's live URL at once (COMBAT asked the same on 2026-12-07, `coord/inbox-claude.md`, no answer). Fix = 2 lines, already written in **PR #337** (codex): the `deploy` job runs only on a manual `workflow_dispatch` on `main`; push still builds and checks the artifact. LEAD tried to make the same edit in its own PR and the permission layer refused (release control), so: **TAP #337 (merge it) or tell LEAD "yes, you may change pages.yml".** After that the public site changes only when someone runs "Deploy game to GitHub Pages" by hand (GitHub app → Actions → Run workflow, branch main) with Viktor's yes. The site then stays at the last deployed build (today's main as of the last merge).

## 2. Merge order for the web release
| # | PR | What | Decision | Note |
|---|---|---|---|---|
| 1 | #337 | manual public deploy (2 lines) | **TAP** | see section 1 |
| 2 | #1081 | W2 plan: ten numbered packets (docs) | MERGE | docs only |
| 3 | #1179 | L5 rider legs along the flank | **TAP/MERGE** | VERIFIED by LEAD 2026-12-10 (side shot, Chromium); only the author or Viktor may merge (LEAD refused by permissions) |
| 4 | #1183 | L3 rules audit: 9 rules as tests + `RULES-AUDIT.md`, removes rifle/pistol icon art | MERGE | tests+docs; check no UI used the removed icons (`grep artIcon`/icons ids), run full vitest |
| 5 | #1185 | horse trails 7-9 m behind the player | FIX | look at it: a horse that far behind must still come when called and not get lost; e2e `g150-horse-aa` |
| 6 | #1190 | L2 pin above subtitles + D-2 speaker walks up (shared sim `npcHold`) | FIX | touches `shared/villages/sim.ts`: full vitest + conformance packs (`docs/conformance`) + story e2e; look at the walk-up |
| 7 | #1082 | Integration of 15 lead PRs (38 commits, branch point 04ff9e6, now ≈100 commits behind) | FIX | rebase on main, full gate; covers #856 #861 #862 #863 #882 #883 #887 #896 #977 #1022 #1024 #1043 #1052 #1069 #1072 (all **COVERED**) |
| 8 | #1016 | REAL-1 P0 story NPC range visibility, preserve IK (+672 lines, ChatGPT) | FIX | review against current `npc-look`/`npc-life` and the persona layer; story e2e |
| 9 | #852 | CRAFT-2 stage 4 by-products and procs | CLOSE-LATER | duplicates ITEMS C2-5 (said in #1082's body) |
| 10 | #1030 | REAL-1 older ten-agent onboarding (31 commits, 16 files) | CLOSE-LATER | superseded by #1081 (check nothing unique in it first) |
| 11 | #365 | world climate clock: 4-hour sky cycle, 3-hour daylight, rare storms (51 commits, 2026-12-07) | PARK/ask | owner request; probably conflicts with the sky work since; ask whether it is already in main before porting |
| 12 | #66, #35 | claude-b SW cache / GPU budgets / leak fixes (2026-12-04..06) | CLOSE-LATER | older than the Pages/perf work now in main; FIN-1 verifies the SW-cache part (#66) is not still needed for offline updates |
| 13 | #882 | ASSET-QA-01 verification tree (docs) | COVERED | in #1082 |

## 3. PARK — not part of the web release (do not merge, do not close)
- **Native / Godot / water / shadow / material studies by ChatGPT (`art/m3*`, 40 PRs):** #847, #849, #851, #853, #893, #901, #903, #904, #907, #908, #910, #911, #913, #914, #915, #916, #917, #919, #920, #926, #929, #930, #931, #932, #933, #934, #938, #943, #944, #946, #957, #959, #980, #982, #984, #1006, #1008, #1011, #1019, #1021.
- **Other ChatGPT art studies (`art/*`, 11 PRs):** #818, #826, #844, #858, #870, #886, #888, #890, #892, #899, #1010 (hero portrait/eyelid/LOD/portable glTF/narrative motion, deer/boar/raccoon, boats, market props, Apple-first plan). Some may be worth integrating later: #1010 (quiet hero motion) and #888/#818 (hero eyelids/LOD) are the candidates; see FIN-3 / L4 briefs.
- **P0 review / QA evidence PRs (`review/*`, `qa/*`, 13 PRs):** #956, #1028, #1029, #1032, #1033, #1034, #1035, #1036, #1039, #1040, #1041, #1054, #1062 (review-only, private-review, M35/M37 sky and shadow review patches, agent intake reports). Their conclusions are inputs for FIN-2/FIN-4, not code to merge.

## 4. Tap list for Viktor (FIN-1 keeps this list current; max 10)
1. **#337** — manual public deploy. Then the family's URL stops changing under them.
2. **#1179** — rider legs (verified).
(Add: each PR a FIN agent may not merge, with the one-line verification.)

## 5. How the public release will work after #337
Every push to `main`: build + checks run, the public site does NOT change. To publish: Viktor says yes → anyone runs Actions → "Deploy game to GitHub Pages" → Run workflow → branch `main`. Before that: `docs/RELEASE-CHECKLIST.md` (FIN-5) all PASS. For the owner's own phone tests of a new build, the same manual run is needed (ask LEAD: "выкати для теста"), or run the game locally.
