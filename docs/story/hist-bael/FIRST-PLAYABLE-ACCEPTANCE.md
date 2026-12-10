# BAEL-12 — first playable proof / acceptance intake (review only)
Parent #1056 / #181. Review branch previous head 651d487555e725252c73a74383c1b10cd72d6ad7, original base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d; observed main 3b567db8d43c1075e8ee67fa16443b9759368fbe (branch 6 ahead/1 behind before this commit). Documentation only; rebase/review before promotion, no change to current P0 or deployment freeze. Reuse existing #874/#881/#851 acceptance and #873/#868 WORLD contract. Not a competing queue or actual QA claim.

## Frozen evidence readback
- ECONOMY-BOUNDARY.md — blob bac534b3756f4ecd471aa12e9af1962146480175
- GLOBAL-TRANSPORT-NETWORK.md — blob ef7e0df636e8034ee33e60c1992d16318fa8a1e8
- INTEGRATION-BOUNDARY.md — blob 02a4361d44b2ee210b193b78e9e03e4872abe3e6
- LAND-AND-LAW-BOUNDARY.md — blob d557ab2bda472601703ae9e49cf938ea6942fe16
- REGIONAL-ARCHITECTURE.md — blob 88ef356ff21022cc2391e456e88083675fcb5a24
- REVIEW-CATALOG.json — blob b009238106d41311cb18f0a9be844c4105f5eab6
Re-read six committed files at exact head, parsed catalog. Actual isolated checks {"sixFiles":true,"designOnly":true,"npcUnique":true,"questUnique":true,"allNPCRefs":true,"npcCoverage":true,"households":true,"householdsExclusive":true,"sliceCount":true,"sliceClosed":true,"prereqBackward":true,"namesDefault":true,"stableQ":true,"eventWindows":true,"origin":true} (15/15); acceptance row checks {"uniqueAcceptanceIds":true,"allHaveCriterion":true,"allHaveLane":true,"priorities":true} (4/4). All historical runtime states below BLOCKED/NOT RUN: authored design data validation is not archaeology, game, CI, native import, render or device proof. Previous checks are not additive proof of runtime.

## Decision gates / blockers before implementation
- LEAD/owner confirm historical world profile separate from legacy, technology era, starter crop (barley/wheat proposal vs potato canon), visual age/level42.0 versus calendar and unresolved late-life endpoint. No silent choice, migration or deletion. Optional original names confirmed by owner, default adapted. Combat 100/100 a quality target, not measured score.
- WORLD: legal modern DEM, dated site plan, independent transform control and uncertainty; exact first tile not yet selected or downloaded. No historical terrain or house model exists in this branch.
- ITEMS: actual existing item/transaction mapping, NPC work eligibility, first paid receipt; current no-rent stalls and legacy economy intact.
- LEAD assigns approved integration hook, existing NPC/settings/quest/transport/camera authority. No competing modules; existing claims and ownership first.
- QA: full project tests, private builds, normal input and actual device evidence missing. No public release.

## Two stages
A: generic private proof on existing #873 Golden Scene (v2 seed42, fixed 500×500m, camp/river/market, day/night/rain). Existing issue reports exported contract and prior tests; not rerun here. Use existing engine and approved scene, not a claim of historical fidelity. One actual funded sale or work order, one NPC interaction, one voluntary training encounter, default name setting and save/rejoin; then strict nadir camera proof. Initial minimal slice can have fewer NPCs/quests than final target. B: real Baelo slice only after geographic and historical approval; modest house/work yard, coast/market, one production chain, 20 NPC and ten chosen quests (catalog firstSlice), both cameras, actual private playthrough. Expand regions and naval combat after proven acceptance. Do not activate unapproved historical content in legacy worlds.
Suggested playthrough (design): arrive safely → inspect shelter/food → optional meet NPC → lawful work or sale and first earned coin → optional supervised spar → overhead view, select existing entity, return → save/rejoin, compare inventory, payment, quest and names. No guaranteed wealth, forced fight, or artificial reset.

## Acceptance matrix — 26 proposed cases; all BLOCKED / NOT RUN
| ID | Priority within historical review (not existing P0 claims) | Review lane (not assigned) | Dependency | Pass criterion | Status |
|---|---|---|---|---|---|
| H01 | P0 | LEAD/STORY | approved historical profile, origin/calendar policy | legacy and historical profiles isolated; no accidental quest activation | BLOCKED / NOT RUN |
| H02 | P0 | LEAD/ITEMS | approved historical starter item | zero coins; no duplicate starter stock; lawful food fallback | BLOCKED / NOT RUN |
| H03 | P0 | WORLD | dated terrain and licensed plan | transform controls/residuals; uncertainty overlay; no false reconstruction | BLOCKED / NOT RUN |
| H04 | P0 | WORLD/ART | one modest house + yard | walkable doors, correct contacts, weather, no fabricated archaeology | BLOCKED / NOT RUN |
| H05 | P0 | STORY/NPC | one stable NPC and schedule | valid existing entity; time, interaction, refusal and resume | BLOCKED / NOT RUN |
| H06 | P0 | ITEMS | one paid transaction | real receipt, conserved coins and items; no extra quest payout | BLOCKED / NOT RUN |
| H07 | P0 | ITEMS/QA | two player/retry and insufficient funds | no duplicate charge/payment; no mutation on rejected transaction | BLOCKED / NOT RUN |
| H08 | P0 | STORY/LEAD | one gated quest | existing quest authority; stable IDs, optional paths, no forced combat | BLOCKED / NOT RUN |
| H09 | P0 | COMBAT/QA | one supervised spar | valid animation/contact, nonlethal, surrender, cancel | BLOCKED / NOT RUN |
| H10 | P0 | UI/LEAD | name mode default and toggle | adapted by default, historical optional, stable IDs and persistence | BLOCKED / NOT RUN |
| H11 | P0 | LEAD/QA | save/reload/rejoin | old saves intact; no replicated quest/reward or ownership mutation | BLOCKED / NOT RUN |
| H12 | P0 | WORLD/UI | BIRD-EYE first proof | strict vertical follow, pan/recenter explicit, restore ordinary view | BLOCKED / NOT RUN |
| H13 | P0 | UI/QA | touch controls | normal interaction on 956x440, no stuck or accidental commands | BLOCKED / NOT RUN |
| H14 | P0 | PERF/QA | actual private device evidence | pinned build, iPhone/M2, matched captures and raw frame metrics | BLOCKED / NOT RUN |
| H15 | P1 | ITEMS | fish processing | one recipe and storage chain, input reservation, cancellation and outputs once | BLOCKED / NOT RUN |
| H16 | P1 | NPC/STORY | 20 NPC schedules and 6 households | economy linkage, unloaded state, no ghost/duplicate activities | BLOCKED / NOT RUN |
| H17 | P1 | STORY | ten quest vertical slice | all reachable optional paths, consistent historical source ledger | BLOCKED / NOT RUN |
| H18 | P1 | ART/WORLD | six Baelo building types | dated evidence, materials, geometry, interiors, rights and LOD | BLOCKED / NOT RUN |
| H19 | P1 | WORLD/ART | weather and atmosphere | clear/rain/day/night; cloud cost measured, no sim mutation | BLOCKED / NOT RUN |
| H20 | P1 | LEAD/STORY | historical time and 42.0 | calendar and XP explicit, existing stature policy, late life unresolved unless approved | BLOCKED / NOT RUN |
| H21 | P1 | STORY/ITEMS | optional land/use encounter | no free ownership, no rent on existing stalls, permissions unchanged | BLOCKED / NOT RUN |
| H22 | P1 | WORLD/ITEMS | first local transport | actual cargo/route, retry and interrupted travel, existing transport preserved | BLOCKED / NOT RUN |
| H23 | P1 | QA/ART | evidence matching | same camera/time/quality, inspect actual render not concept references | BLOCKED / NOT RUN |
| H24 | P2 | WORLD/STORY | first Baelo–Tingis voyage | dated port/route evidence, no fake ETA, explicit time/cargo | BLOCKED / NOT RUN |
| H25 | P2 | STORY | regional campaign expansion | 30 quests/15 anchors only after first slice proof, no historical event rewrite | BLOCKED / NOT RUN |
| H26 | P2 | COMBAT | mounted/formation/naval expansion | individual combat accepted first, no competing combat authority | BLOCKED / NOT RUN |
Each result needs build/source SHA, actual test command or reproducible normal input steps, platform/version, seed/time/weather/camera/preset, raw log/capture hash, expected/actual, PASS/FAIL/BLOCKED/NOT_APPLICABLE, linked defect and owner. Never present software screenshots as phone/native performance or mock arithmetic as runtime. Existing #881 intake and #851 metric format authoritative; actual device target iPhone12/13 + M2 8GB; use approved frame budgets, not fabricated FPS. No hidden unresolved P0. Final accept/hold by LEAD/WORLD/owner.

## Next exact action / suggestions (#363)
LEAD review decisions and assign one small paid-transaction/quest proof using existing API, no new runtime until approval. Request WORLD source/plan for first house and legal terrain data; link actual candidate SHA. Independently prepare one isolated source/catalog validator if scope approved; no duplicate QA tools. Better: prioritize one first coin plus one good duel; simpler: reuse #873 for generic mechanics; faster: defer 30 quest activation until first ten and profile safe. No source changes, runtime tests, merge, PR, deployment or peer approval observed.
