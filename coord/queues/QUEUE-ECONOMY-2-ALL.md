# ECONOMY-2 — cross-lane execution plan (owner direction, 2026-12-04)
Read docs/world/ECONOMY-2.md and existing queue files. Additive plan, not replacement of ongoing I1–I10/W1–W10/K1–K10; Lead to approve stage splice and server contracts. No new runtime code in this handoff. Existing work remains top priority where unblocks camp and world. Verified main at 9cffc069: COMBAT C3 merged (913/913 reported); WORLD A1 merged, A2 next; ITEMS B1 merged, I1–I10 queue assigned; Grok T5 village sound and push tooling delivered and explicitly asked for next task; do not assume other agents running without current evidence. ChatGPT art tasks stay assigned.

## Lead — integration and architecture (L01–L08)
L01 P0: accept this design as review candidate, publish queue links to all inboxes, declare ownership of new shared/exchange/**, shared/enterprise/** and server persistence; define DTO versioning and tick units. No conflicting edits.
L02 P0: request ITEMS fix unfunded E1 sales and pack payouts immediately, before automation; independently audit other coin creation, current legacy pricing and idempotency; add explicit source/sink ledger contract. Preserve existing save assets.
L03: review progression I1 and generous cargo E1 before expanding markets; per-member equipment wallet/inventory and grade/uid are prerequisite.
L04: coordinate world path/warehouse IDs, shared access, commands, offline clock and persistence boundaries. Each state transition atomic; durable receipt and recovery after server restart.
L05: integrate 3 commodities/2 regions first, old E1 adapter read-only or clearly isolated; no parallel contradictory pricing. Feature flag per world, migration fixture and rollback plan.
L06: approve one sawmill, one NPC worker, one player contract; no full automation until ledger/escrow tests green.
L07: review stress report, CPI/novice affordability/monopoly, quality 75% rule and current real-client evidence; promote only after gates pass.
L08: publish staged roadmap and coordinated build SHA, smoke and 2-phone QA; handle blockers and cross-lane requests after each 3 tasks. Do not merge mock UI as live.

## ITEMS / claude4 — economy authority (E01–E12)
Splice E01 before I7 and immediately if Lead approves; E02 coordinated with I2/I3. I1–I10 not canceled. Maintain current ITEMS file ownership; ask Lead for new modules.
E01 P0: treasury funds check before mutation/tx claim in villageTrade sell and packDeliver; reject or explicitly quote affordable partial fill. Audit buy/craft/sell, gifts, barter and pack bonus, invalid amounts. Unit tests empty/partial treasury, replay, inventory unchanged on reject.
E02 P0: currency and item ledger, integer minor units/grams, bounded inputs, durable per-world tx dedup beyond 256-entry ring; per-member gear and inventory audit; invariant fuzzer I2 plus restart and two-client tests. Distinguish transfers from issuance/sinks.
E03: generous weight and capacity parameters in ECONOMY-2, all item weights defined, no penalty <=100%, Family floor .75, cart mass rather than count; migrate without deleting cargo. Audit stack and slot logic, equip/unequip broken bag; real gathering throughput, maintain affordability.
E04: unify item-specific catalog and prices; compare both current price tables and all recipes including mass conversion, yield, quality, time and upkeep. Legacy seven-key adapter remains until migration. Tests no zero-input/time arbitrage, grade/uid retained.
E05: funded order book core for wood/stone/ingot in two regions, price-time priority, integer reserves, partial fill, maker price, cancellation and price improvement, IOC limits and fees. Seeded fuzz, self-match/related account XP exclusions, expiry, restart; server owns prices.
E06: exchange read/write DTO, quote/revision/expiry, market depth, fills, escrow/wallet, location; actual volume/OHLC, stale/no liquidity. Coordinate G08–G10. Tests for two clients and large order execution.
E07: NPC household production and consumption, funded demand, reserve essential stock, wage/tax circulation, bounded explicit issuance. Five regions later; avoid infinite NPC buyback. Measure stockouts and real prices.
E08: one production job engine, material/fuel/tool/output reservations, worker slots, wage escrow, deterministic craftDistribution/jobRoll, completion once. One sawmill first, 100 wood -> 200 planks per existing recipe. Crash/restart/blocked/full-storage tests.
E09: NPC worker hiring, voluntary adult roster, shift assignment, skills, housing/commute, wage transfer, bounded offline catch-up via persisted authoritative tick; no double shift, no child labor, no punishment for offline family. G12/G13 contracts.
E10: funded player work order escrow, verify exact quantities/grade/location, partial/cancel/expiry, permissions, contractor skill XP only from actual action. G14 contract. No real money, no speculative leverage.
E11: warehouse delivery and physical freight accounting with WORLD route API, escrow cargo and fees, load/unload once, full destination safe, no teleport. Automation policies max input price/min sell price/stock target/budget and pause reasons. Five-region rollout.
E12: I7 extended 1000 economic hours × 5 seeds across solo/co-op/mature/oversupply/treasury stress/no players/whale/75% Legendary. Report CPI, real novice income, stockout, utilization, margin, concentration, fill rate, sources/sinks and all invariants. Tune only on evidence; no deterministic zero-input positive loops. Expand professions I8/I9 after core works, preserve all I10 save gates.

## WORLD / claude3 — economic geography (WE01–WE07)
Continue W1–W10 as assigned; economic work piggybacks W2/W4/W5 and only after navigation contracts.
WE01: measure renewable resource nodes by region, harvest/regen budget and route travel; stable node IDs and visual harvestability. Distinguish decorations. Coordinate E03 throughput, no core pricing.
WE02: define buildable plots, village project footprints and accessible storage sites; protect quest/road/bridge/camp anchors. Test 5 seeds and path reachability.
WE03: route graph distance/travel estimate for walk/handcart/horse/wagon/boat; slopes, bridge clearances, ford/dock constraints, alternate paths. No guaranteed payout based on distance alone. Publish pure route DTO.
WE04: authoritative physical warehouse/depot/port IDs and cargo handoff locations; permissions from W1. No implicit teleport. Test all 5 regions, load/unload sites accessible.
WE05: workforce and workshop space: home/workplace slots, commuting route, occupancy, farm and industrial footprints, shared worker slot id. Render aggregate crews/LOD, simulation independent of meshes.
WE06: local logistics shipments use persisted route progress, safe pause/resume, no duplicate arrival, blocked destination returns reason. ITEMS owns cargo ledger, WORLD path and spatial state only.
WE07: scale test 3 players, 60 work slots, many routes and 30 warehouses; sector culling/AOI, record tick p95, bytes/s and physical-phone perf separately. Do not alter resource density to compensate for economic bug.

## COMBAT / claude5 — reward integrity and freight protection (CE01–CE05)
C3 network merged per handoff; keep K2–K10 as planned. No autonomous money/balance edits.
CE01: extend K2/K10 with durable reward IDs and exactly-once issuance event; replay/reconnect/rematch never duplicates. ITEMS owns ledger and rarity rules.
CE02: quantify combat rewards and loot sources by L1/5/15/50/150, repeat vs first kill, group contribution, time and input costs; report to ITEMS E12. No guaranteed money farming.
CE03: guard/calm/rescue escort event contract for transport only after WE03 and E11; meaningful opt-in service, payout funded by contract escrow; Family nonviolent safe delivery and no permanent item loss, Hardcore rules explicit.
CE04: protect workers, cargo, offline players/children per mode; no forced raids or loss in Family; emit threat events for world/enterprise UI without changing inventory/coins directly.
CE05: co-op tests of escort, disconnect, boss reward once, simultaneous delivery and combat; profile events, avoid reward/transport duplication. No new PvP/robbery expansion until Lead/owner approval.

## Grok/Cursor — G01–G18
See QUEUE-GROK-BUILD.md. G01/G02/G03 immediately actionable after Lead ack; G08 independent mock lab; G04–G18 ordered by real server contracts. No duplication of ITEMS repair, WORLD map, or ChatGPT art. QA and visible features remain one task per patch.

## ChatGPT — economic design, tests, visual assets (A01–A08)
A01: ECONOMY-2 spec, executable reference and scenario test vectors; review-only, independent of authoritative runtime.
A02: calculate affordability and income by cohort from real gather, craft, price and XP curves; test generous weights in concert with costs, inventory and transport.
A03: mock economic simulator with household budgets, NPC work, two region books, price-depth and freight; expand to 5 regions; publish assumptions and failed scenarios; no claims of game tests.
A04: complete T31 village kit/architecture, workshop/warehouse/cart/port models, low draw-call worker rigs; assets only with hook requests. T30 graphics stays priority.
A05: T34 item art and economy UI style tokens for exchange, grades, enterprise icons; no duplicate UI implementation.
A06: T33 regional content and supply chains with actual catalog IDs; propose new recipes, do not edit ITEMS files.
A07: NPC workforce character/portrait/voice design, roles and personality, voluntary contracts and T35 dialogue/vignettes; no child labor, no forced romance.
A08: review economics integration against original owner goals and tests, independently audit cash flow and UI math, report bottlenecks and next concrete patch.

## Dependency milestones / integration
P0: L01–02 + E01–02 + G01–03 + W1/W2 + K2. Independent art and G08 continue.
P1: E03–04 + WE01–03 + I1/I3, G04–06, A02. Weight/XP/price calibration first.
P2: E05–07 + L05 + G08–10 + A03; 2 regions, 3 goods, actual funded orders. No automation until green.
P3: E08–10 + WE02/05 + L06 + G12–14; one NPC/sawmill/player contract, then expand.
P4: E11 + WE03/04/06 + G11/G15 + CE03/04; physical freight and 5 regions.
P5: E12 + WE07 + CE05 + G16–18 + L07–08; acceptance/stress/real phone.
Every lane: DONE/IN REVIEW/BLOCKED, exact commit, tests actually run, screenshots if visible, how owner sees it, next task and Suggestions. When blocked, switch to independent task and return later. No duplicate core, no direct changes to hot files without approved hook, no claim of acceptance from this docs-only proposal.
