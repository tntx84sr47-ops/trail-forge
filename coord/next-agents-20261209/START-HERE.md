# START HERE — concrete first work, verified intake 2026-12-09 ET

This is a starting aid for existing 01–10, not another registry or permission to claim another lane. Main inspected f0f8747f5db5e031d4cf63a6b3873efca1b7cebc. Latest #181 always supersedes. Source inspection only, no test execution or product changes.

## 10 immediate entry points
| # | Start at | First executable result (after exclusive claim/owner agreement) |
|---|---|---|
| 01 | `docs/art/LIVE-AUDIT.md` blob e67bef0; `scripts/art-live-audit.mjs`; ART-INT1–5 in `coord/TASKS.md`; #1028/#1029 | Re-run existing live reachability audit on actual new HEAD; distinguish genuinely live from lab-only, not simply imported. Compare before/after for one approved selective candidate, record exact hook and rollback. No duplicate NPC gesture layer: ART-INT3 dropped it because npcLife already performs gestures. |
| 02 | #1027 run 48450737193, #728 run 48143436182, #337 release pause | Fetch actual failed job logs, reproduce first actionable failure with existing scripts; current main Tests 48453002512 in_progress, Pages 48453002612 success at inspection. Do not claim full CI green. #337 open, public pause not technically assured. Work in review branch; no deployment. |
| 03 | `scripts/bench-eval.mjs` blob b120d0b, `tests/lead-bench-eval.test.ts` (referenced by actual source), existing PERF receipts | Reproduce false PASS of invalid and incomplete reports using real existing evaluator and test runner. Agree ownership with PERF before production changes. Keep old village for transferable regressions only; later paired device receipt on approved new route. |
| 04 | REAL-1 owner canon pin 93b321e; story proposal branch chatgpt/real1-new-life; T-42 STORY-SUBS | Baseline first-hour smoke on existing route, with actual inventory/coin/prompt/rejoin assertions; separate legacy from approved new origin. Flag 150-coin start-capital collision below; no blanket change or mandatory cinematic. |
| 05 | T-41 SAVE-SAFE-1 already merged #928, `shared/start-capital.ts` idempotence and save restoration | Do NOT rebuild backups. Independently test existing snapshot/restore, old save and reconnect on fixtures. TASKS says TF_BUILD_SHA deploy-server integration is pending owner; escalate to LEAD, do not edit workflow. Report actual recovery outcome and preserve input copies. |
| 06 | #167, `npm run test:e2e:hud`, existing QA pull/smoke scripts | Run existing HUD test group and T29 smoke; add only missing touch marker / report / panel regression after claim. 956x440 + other supported sizes, actual touch vs emulated explicitly. |
| 07 | T-37 ITEMS, IQ2/E1, C2-4 claimed, live audit workpiece/held-prop/outfit modules | Verify one real gather→craft→sell ledger using existing authoritative market/transactions and current live adapters. C2-4 bench attachment owned by ITEMS; do not rebuild. Identify a missing visual binding only with ART/ITEMS permission; check no free reward/coin duplication. |
| 08 | #935/#937/#940/#877, existing horse anatomy #1023, HERO-PERF #1009 and #181 7572614348 | Use 50864b7 narrative catalog snapshot API only for independent review of existing 9 beats; ART-11 owns adapter/neck, no new motion controller. Test actual live actor/horse, local-only surface patch 485a1205 if approved; verify NPC/remote unchanged. P1 narrative polish parked until P0 actual acceptance. |
| 09 | #375/#367, `GOLDEN-SCENE.md`, WORLD T-36 and OD-2a, ART-INT4 | Existing camp anchor and actual route baseline; present concrete asset/placement inventory and layout for WORLD/LEAD review. Reuse already live NPC routines, houses, crossings, plants; identify actual gaps rather than reproducing 10 older lab modules. No new geography before approval. |
| 10 | #880/#881, #936/#941, T-45 GLTF-CI completed in TASKS | Start with existing runner and locked glTF validator: `npm run check:gltf` (baseline includes 8 known errors of 46, not zero defects). Verify current exact pins and actual Godot import separately; coordinate QA-E, no second validator. |

## A real canon compatibility risk, not proven runtime failure
Owner canon (93b321e, docs/art/OWNER-CANON-REAL1.md) explicitly specifies new REAL-1 hero alone, age ~14, half sack potatoes, zero coins, no free tool/estate/mount. Current `shared/start-capital.ts` blob 5ca4a89 implements owner 12/08 requirement for family and villages: CAPITAL.member=150, perResident=10, min=60; grantStartCapital loops state.players and tops any ungranted account up to 150, no origin exemption visible in this function. Existing status board S-4ea0a71 says wired in save.ts/create-game.ts. We have not verified exact caller behavior for a new REAL-1 origin; no live test and no proof a specific hero received 150.
Agents 04/05/07 + LEAD/ITEMS: reproduce using exact current origin and save path; preserve legacy family and village grants, new-origin zero start if approved/integrated, once-only semantics, late join and restore. Distinguish player account vs other family members. Do not reduce existing money, remove grant globally, create second market, or silently resolve disputed canon. If new origin not yet live, state BLOCKED on real-origin test and use a regression fixture with approved contract.
Source: https://github.com/tntx84sr47-ops/trail-forge/blob/93b321e7569b86e05c073327c5450e2a42ba83c1/docs/art/OWNER-CANON-REAL1.md ; https://github.com/tntx84sr47-ops/trail-forge/blob/f0f8747f5db5e031d4cf63a6b3873efca1b7cebc/shared/start-capital.ts .

## Audit status, not current coverage percentage
LEAD's historical live-art audit: 68/105 gfx modules not drawn in game at audit snapshot (after #1003/#1004/#1007/#1012 and ART-INT1/2/3). Main already includes later anatomical horse (#1023); rerun actual generator before quoting current counts. Do not equate import reachability with visually accepted output. ART-INT1 costumes, ART-INT2 dungeon (relief not wired), ART-INT3 regional lanterns already marked done in TASKS; ART-INT5 dropped duplicate. Reuse instead of rebuilding.

## Existing command inventory (read from package.json / CLAUDE.md; NOT executed)
- `npm ci && npm --prefix client ci` (only if dependencies not ready; no new packages without review)
- `npm run check:fast` (targeted smoke, not full)
- `npx tsc --noEmit -p . && npx tsc --noEmit -p client`
- `npx vitest run`, `npm run check:photos`, `npm run build:client`
- `npm --prefix client run dev`, `npm run test:e2e:hud`, `npx playwright test tests/e2e/t29-smoke.spec.ts`
- `npm run check:gltf`, `npm run bench:mac`, `npm run qa:smoke` (inspect options and test-only data first; no owner save).
Full CI and real browser/hardware evidence must be captured at actual candidate SHA. No fake pass when dependencies/Chromium/Godot unavailable.

## Canonical files
`coord/TASKS.md`, `coord/OWNERSHIP.md`, `coord/HANDOFF.md`, `docs/suggestions/status.tsv` (confirmed actual path), `docs/suggestions/BOARD.md` generated. LEAD reconciles registry and hot files under latest #181. Historical CLAUDE.md/coord/QA.md deployment guidance conflicts with owner freeze and is not authorization. Suggestions per #363: use existing tests and APIs first, require one exact reproduction before any new patch, distinguish accepted legacy behavior from new-origin contract.
