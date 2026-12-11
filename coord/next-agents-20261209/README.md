# REAL-1 — Next agent wave 01–10 (2026-12-09 ET)

Owner request: launch ten agents by numeric message 1–10. This is an onboarding index, NOT a competing task registry, a claim, or permission to deploy. All execution claims go into the existing REAL-1 tree. Base reviewed f0f8747f5db5e031d4cf63a6b3873efca1b7cebc; main may advance. Read current #181 before acting: https://github.com/tntx84sr47-ops/trail-forge/issues/181#issuecomment-7571014567.

## Start by number
When the owner sends a standalone integer 1–10 in a Trail Frontier agent session, read this index and the matching zero-padded file (01.md … 10.md) from branch coord/next-agents-20261209, or main if LEAD has merged these docs. Do not wait for additional assignment text. First verify current claims, base SHA and latest changes, then execute the largest independent P0 tranche within your scope. If the old owner already fixed it, validate and integrate the actual fix; if fully accepted, take the next stage with the same owner, not a duplicate. Continue as far as tools permit now, preserve resumable checkpoint.

| Number | Package | Initial coordination |
|---|---|---|
| 1 | [INT-INTAKE](01.md) selective integration | LEAD |
| 2 | [CI-RECOVERY](02.md) red tests and release freeze | LEAD/LIVEOPS |
| 3 | [PERF-REPRO](03.md) benchmark correctness and hitches | PERF |
| 4 | [PLAY-LOOP](04.md) first playable hour | WORLD/ITEMS/GROK/COMBAT |
| 5 | [SAVE-REJOIN](05.md) save/transaction recovery | LIVEOPS |
| 6 | [INPUT-QA](06.md) actual touch and QA | GROK/COMBAT |
| 7 | [ECON-PLAY](07.md) gather/craft/sell | ITEMS |
| 8 | [HERO-INTEGRATION](08.md) character/mount/gear acceptance | ART/QA-B |
| 9 | [WORLD-ROUTE](09.md) camp/ford/market/stable | WORLD |
| 10 | [NATIVE-BRIDGE](10.md) existing Godot runner and evidence | WORLD/QA-E/F |

## Current verified intake, not acceptance
- #181 directs P0-0 to P0-3, public release paused (#337), LEAD alone owns canonical TASKS/status.tsv, merge and hot files. Tests #1027 and Nightly #728 are open red alerts at inspection; check newest runs.
- Owner Mac/iPhone reports are for ae1285e, not latest main. Mac High 58/60/60 FPS, worst camp 3933ms, invalid saver flag; iPhone High 44/40/45, worst 5909/541/269ms, valid flag. See #181 comments 7572240326, 7572277307, 7572447803 and docs/perf/DEVICE-2026-12.md. Web/ANGLE is not native Godot Metal. No inference of cause of stalls.
- Existing sky PR #1028 remains a draft at inspected head 38d2e68, NPC #1016 CPU receipt a216f3f, M38 rocks validator receipt fe449f5, QA-C corrections receipt f13e89f. Confirm before choosing; source/test evidence does not establish live integration.
- Existing claims #935 hero, #937 face, #940 horse, #939 architecture, #941 native terrain/water, #942 wildlife, #936 lighting, #874 and #876–881 QA A–F must NOT be duplicated. Help the existing owner with independent tests, compatibility, integration or acceptance only. P1/P2 parked per #181.
- Historical chat reports were recovered in excerpts, not complete transcripts of 30 capped sessions. Verify claims in repo, don't rely on assistant-reported counts alone.

## Parallel sequence and interfaces
Start 1,2,3,5,6,7,8,9,10 concurrently on separate ownership boundaries; 4 may build baseline route fixtures immediately, then run integrated route after 5/6/7/9 deliver. 1 takes selective reviewed candidates only after owner consent; 2 provides CI and build pin, 3 performance receipt, 10 runner. QA-F consumes matched actual captures; LEAD chooses merges and exact private preview. Each agent may develop independent tests while awaiting dependencies; don't mark dependency DONE.

## Definition of done
1. Claim existing owner-approved scope; exact baseline and last SHA; narrow changes in independent branches, draft PR; no public deploy, no direct main changes.
2. Deliver actual code/test fixes when possible, not just a report; existing API/runner/harness only. Test before/after, regression, integration, full CI; record exact commands, exit codes and artifacts. Never label synthetic/unit/CPU checks as live, native or hardware PASS.
3. Preserve old saves, reversible switches/rollback, no duplicated systems. Record blocked prerequisites and exact next step; do not delete previous work.
4. Every commit: actionable better/simpler/faster Suggestions per #363. Every handoff: owner, exact pins, changed files, tests, unverified/risks, rollback, next action, peer question and actual response if any. Only LEAD reconciles canonical registry and merge.
5. Final gate: exact private build SHA and actual served pin, full CI green, first playable loop, valid matched browser/device evidence, no unresolved crash/import/input/save blockers. Native M37/M38 separate from web. Public deployment only after explicit owner approval.

Planning estimate per package 5–8h of work, not a promise of background execution. Reprioritize against newest REAL-1, not this static snapshot.

## Latest priority clarification (read before number assignment)
Mandatory companion: [GOLDEN-SCENE.md](GOLDEN-SCENE.md), based on #181 comment 7572560351 and existing #375/#367. Agent 09 prepares the approved-world layout/asset inventory; 01/02/03/04/09 have updated instructions, all ten use the common gates. Existing primitive village is a regression control, not final visual quality. No unapproved geography or duplicate model/engine production. Read canonical `coord/TASKS.md`, `coord/OWNERSHIP.md`, `coord/HANDOFF.md`, `coord/QA.md`, and `CLAUDE.md`; `coord/status.tsv` was not found at inspected main, use the actual registry path supplied by LEAD rather than creating one. Latest REAL-1 supersedes outdated direct merge/Pages deployment guidance. No public release.

## Concrete first action for every number
Read [START-HERE.md](START-HERE.md) for the ten verified entry points and first executable result. It also records actual canonical status path `docs/suggestions/status.tsv`, already merged T-41/#928 and ART-INT packages to avoid duplicates, historical live-audit scope, fresh hero catalog pin, and a potential new-origin/start-capital compatibility issue for agents 04/05/07. Recheck current HEAD before running.
