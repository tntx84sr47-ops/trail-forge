# Agent 04 — REAL-1 zero-origin compatibility receipt

Status: P0 integration support; source/isolated V8 evidence only. No runtime implementation, no main or deployment. Current inspected main 2ee77438a1297afbc0b66291e5c954e6ae73aebf; review branch base 59eb985. Owner canon #181 (93b321e) requires 0 coins, half sack potatoes, no free tool/weapon/mount, optional companions, at least three viable noncombat routes. Existing legacy worlds must retain their behavior.

## Exact sources
- shared/create-game.ts a03d5d8a2cecab63ef4214ce0051a9a5c82acab3: toolFits L894–898, equipped L1006, gather progress L2004–2050, action L2297–2460, setHotbarItem L2595–2604, eat/drink L3395–3414, sellToTrader L3458–3481.
- shared/repair.ts 87e42258737e791c2d770619a2161341897e0706: toolInstance, toolHolder and toolCycle L232–264. No holder is a valid legacy/basic tool fallback, not a security fix yet.
- data/items.json 49b2f0449a0b4c87f5bf8db8597683343905cbf3; data/plants.json 7f6d81b3163e90be5f136b8e6fbfef16d7b9b3a3; data/recipes.json acdc324eb89f1946ae919267e92c7b363640f05b (67 recipes).
- shared/market.ts 8e384d1ed94a9a5fe479d343eaeb486f314b60df: seven stock keys; food maps to meat, not potato. contracts.ts 3bc5af3c8f63fd28b3393a0b971247d29190039e player-posted funded delivery orders. shop-work.ts 3825be3b6415ef2854d2b6f9dfcce6f2b05bffdb workshop shifts currently give XP/speed, not player wages. dialog.ts 13e9b1c5632c8ad36a20560f1b59a2a2241813a1 hire is NPC working for player.

## Executed isolated V8 readiness probes (3/7 match desired outcome)
Exact toolFits/equipped/toolCycle function bodies extracted from fetched source, stripped TS signatures/one nonnull assertion only; toolCycle toolHolder mocked to return null to exercise explicit fallback, no complete game or inventory simulation. Catalog/recipe data read as actual JSON. Hypothetical potato ID is a proposal, not shipped. These are checks of compatibility with a future zero-origin adapter, not failures in supported legacy behavior.

| Probe | Observed | Desired | Result |
|---|---|---|---|
| Null hotbar matches resource kinds | [] | [] | MATCH |
| Empty bag with inherited hotbar, slot 0 | axe | null | GAP |
| Inherited axe and empty bag, resource matches | tree, carcass | [] | GAP |
| Selected axe with missing durability holder (mock) | speed=1, yield=1 | 0,0 in new strict origin | GAP |
| Potato catalog ID | absent | present approved ID | GAP |
| Zero-input recipes | [] | [] (avoid free mint) | MATCH |
| Recipe dependency closure starting with only potato | potato only | no manufactured goods without input | MATCH |

Recipe closure ignores stations, unlocks, quantities beyond availability and labor, so is an optimistic upper bound; no new outputs reachable. This does not prove the full game softlocks: existing log pickup, trader/quest rewards, NPC world state and travel remain untested. No browser, TypeScript, full createGame or physical device run. 

## Ownership / recommended integration order
1. LEAD/GROK: versioned origin identifier, persist identity through save/reconnect and distinguish independent hero from old family/account grant. Do not infer from age or balance. Clear inherited hotbar, durability, tool levels/ownership as appropriate, no free gear from slot selection; preserve legacy starter behavior. Combat/ITEMS review actual selection and wear checks together, do not globally disable plain tools. New-game capital marker issue remains with 05.
2. ITEMS/07: approve potato ID/quantity/weight and actual food/seed/trade semantics, no silent substitution of generic vegetables. Existing eat accepts meat or two fiber; drinking requires water skin or standing in water. Existing market food key maps to meat; route first sale via agreed existing authoritative market/trader path. Work shift grants XP, not wage: funded paid work is a missing integration choice, not another market. Three proposed viable paths for review: lawful ground pickup→sale; funded NPC task→pay; potato reserve/plant/food or trade→purchase. No guaranteed profit or free refill.
3. WORLD/09: provide actual reachable well, safe shelter, route and harvestable/pickable starter materials; existing pickLog needs an actual log, not assurance of a fresh-world free pickup. Stable in Golden export vs live location remains unresolved.
4. Agent04: use existing #1034 route/ledger/reload spec as legacy control; when origin approved, create through actual player-facing selector, check before first action and after save/rejoin; assert empty or legitimately earned slots, no unauthorised equip, zero initial balance, exact approved potato inventory, noncombat route and no duplicate reward. Test all three recovery routes independently; no test injection accepted as full first-hour proof.

Suggestions #363: use explicit origin contract, separate legacy allowance from ownership checks, avoid global wear or starter grants changes, agree one item ID and paid-task adapter before art/quest tuning. Next: private runner + actual approved origin creation; preserve current PR and request owner response. Rollback: omit receipt; no runtime change.

## Follow-up: reuse the real food command, not a second hunger system
Inspected main b917448ec9f5253737b8c1142247550a9e6b65f6. The narrow eat command uses meat/fiber, but it is NOT the only way to eat: generic useItem reads ITEMS[id].use, and itemsCommand runs before that switch, routing vegetables to eatCrop. Existing graded vegetables are supported. Do not interpret a direct test of the fallback switch as a live bug.

Exact source pins: create-game.ts a03d5d8a2cecab63ef4214ce0051a9a5c82acab3 L2226–2269, inventory.ts 197a6b11b721da4e3f4cf12d183c8f3f550edd24 (plain/takeItem), repair.ts 87e42258737e791c2d770619a2161341897e0706 L638–642, crops.ts a9332569bbbad937c9cb1764acbe4110f2bfad12 L109–128, items.json 49b2f0449a0b4c87f5bf8db8597683343905cbf3. V8 executed the actual selected dispatcher branches, eatCrop, plain/takeItem and useItem fallback with TS annotations/casts/non-null assertions removed. Synthetic state, actual catalog except two hypothetical potato cases with illustrative hunger=30 (not approved balance). Starting hunger=30, HP=60, maxHP=100. Tuple hunger/HP/remaining quantity/toast count.

| Case | Observed | Expected |
|---|---|---|
| Plain vegetables (2) | 60/60/1/1 | same |
| Standard vegetables (1) | 60/60/0/1 | same |
| Good vegetables (1) | 68/60/0/1 | same |
| Excellent vegetables (2) | 75/70/1/1 | same |
| Mixed grades, default lowest first | 60/60/1/1 | same |
| Explicit excellent | 75/70/1/1 | same |
| No vegetables | 30/60/0/1 | same |
| Hypothetical plain potato (2) | 60/60/1/1 | same |
| Hypothetical graded potato (2) | 30/60/2/0 | 68/60/1/1 if adopting existing crop grade multipliers |
| Unknown potato in current catalog (2) | 30/60/2/0 | same |

9/10 desired outcomes; all 8 existing-catalog behavior checks match, 1/2 hypothetical potato compatibility checks matches. No confirmed existing food regression. The initial fallback-only probe was incomplete; actual dispatch precedence resolves vegetables. Recommendation to ITEMS/07: define plain starter potato with approved use data and no invented recipe, then reuse existing food/graded-crop dispatch if graded potato harvests are approved. Do not change CROP_ITEM alone (would break vegetables); no new hunger system or global inventory semantics. Farming still needs approved planting and trade path, not just edible item. No full game/browser/device run.

Historical real W11 receipt docs/world/first-hour-walk.json 0fae70f8fb7f730c7f12b949266d2b303b330ed1 v2 reports camp→Meadow reached 58s, story lantern 119s, 228 samples, draw p95=111, no page errors, SwiftShader; historical receipt not new run, route not new approved landscape or first-sale/reload. Local attempt this pass: git ls-remote DNS failure, localhost:4851 refused, no checkout. PR remains draft; raw PR REST reported mergeable=true/clean at head b5363b01 (connector boolean false initially; no actual merge attempted). New source implementation and private runner acceptance remain blocked. Suggestions #363: prefer existing food command and exact dispatcher tests, no duplicate system; run existing single private test before adding more proxy cases.

## Follow-up: free road recovery and first paid task (main b917448e)
Source-based integration map, not new systems or a newly executed walk.

- Roadside sights already exist in world v2: shared/world/roadside.ts 51374def8f47a6da38c9d848e6ff10bf20d2ea29. At <=3.5m, on foot, a spring restores 60 thirst up to 100, a bench restores stamina to max; neither charges coins/items. Placement roughly 120m candidates, rejects wet/steep/near-anchor spots, alternates spring/bench across accepted sights. This does NOT guarantee a spring on the approved route. V1 none. UI roadside-ui.ts 310cacc37fd6acbb5975e19f7ff2e8c47b6abbb4 uses the real roadsideUse command. Existing world-roadside.test.ts and world-wq4-a2-roadside.spec.ts cover interaction; latter uses position/vitals injection, not continuous walking.
- Travellers (shared/world/travellers.ts c230aee71ac55fa0463cb6bb4446f23d3290a167) tell directions, last spring/bench and rumours; talk records map clue, not a cash task. Courier discovery XP (shared/courier.ts 6bd0de23ba8dd56f668a1e29e3391a7761cedf97) is not currency.
- Freight (shared/freight.ts 38a3d6809fad8ad90c700bd31577716938eb7bf3): a zero-collateral contract can carry goods supplied by a funded poster, with payment and goods in escrow, and no purchase by hauler. Existing tests/lead-courier.test.ts 60031bb29e9ad3c55e169321801126b1b3bfe73b posts from Dad to Kid with col=0. Existing code requires a distinct valid member as poster, not an automatic NPC offer. Thus not a guaranteed single-player first wage. ITEMS/07/LEAD decide a village-funded posting adapter using existing escrow and funded ledger (no unlimited mint, no duplicate freight system). Do not silently seed a second player for the new-origin acceptance.
- Village Needs (shared/village-needs.ts 334a1ad03032f3ca7fdc76b6c6a32038f9d3d53a) pays from treasury for supplied goods; no goods means no payment. Earliest explicit coin reward in data/quests.json 39eb8aba16cc31690273a61db42a869115c1ab6f is ch3_shrine 80, after earlier required chapters. Do not mistake old quest rewards for guaranteed immediate wages.

### Legacy story gate source execution
Actual COSTS, missing/pay (shared/story.ts f8772aa9197728458cb168590b7e97d75245aedc), plain/takeItem/itemQty (shared/inventory.ts 197a6b11b721da4e3f4cf12d183c8f3f550edd24) executed in V8 after mechanical TS erasure. Four material gates x three synthetic inventories (illustrative 3 potato units only; exact required goods; first required input one short): **12/12 expected outcomes**. All potato-only and short cases refuse without consuming any rows; exact cost succeeds consuming only required inputs, leaves potatoes untouched. Not a live story run or an approved potato quantity.

| Legacy gate | Actual cost | Potato-only |
|---|---|---|
| bridge | 6 planks + 2 rope | refused |
| deal | 4 fiber | refused |
| boat | 3 planks | refused |
| net | 3 rope | refused |

From data/recipes.json acdc324eb89f1946ae919267e92c7b363640f05b: 1 wood -> 2 planks, 3 fiber -> 1 rope, station none. Bridge path plus boat/net uses 9 planks and 5 rope (at least 5 wood and 15 fiber if crafted from scratch with no other costs; one plank left). Deal path uses 4 fiber; storyAction only charges boat/net materials on bridge path. These are legacy costs, not proposed new canon. A potato-only hero cannot pay any legacy gate until obtaining other goods. No actual full-game softlock established; the new origin must remain distinct, and legacy gate must not force combat or contradict approved route.

### Acceptance sequence for the already approved route
WORLD/09 mark an actually reachable spring/rest point along continuous camp/ruins -> gorge/bridge -> market/stable; preserve existing geography and prompts. ITEMS/07 choose an available funded first-task or legitimate ground-good path and verify no starting purchase/fee. LEAD/STORY decide whether old material gates are optional legacy path or adapted for the new origin. Agent04 checks real continuous arrival and first earned coin, without setting position/inventory/vitals; attach before/after at water/rest, contract/market, save/rejoin; a failed gate is a finding rather than reason to inject goods. Existing opt-in #1034 remains legacy control. No competing production change. No actual browser/build/tsc/device run this pass; local checkout was unavailable in preceding attempts. Suggestions #363: reuse springs, travel clues, escrow, food and optional routes; never assume availability from a synthetic fixture.

## Follow-up: first tool purchase and ownership (main b917448e)
The current family loadout is intentionally based on always-owned starting tools. It is not sufficient to clear inventory, hotbar and toolDurability when introducing a distinct zero-origin hero.

Actual loadout.ts 473093bafc4308758c27f3e9c6cbc265b2f7d910 slotOf/candOf/candidates, class constants and actual data/items.json 49b2f0449a0b4c87f5bf8db8597683343905cbf3 replayed in isolated V8 after TS erasure. Mock isDurable/itemMax/sgSpec/GRADE_EFFECT/offeredHere (neutral effect and full condition; empty bag means bag offer path not invoked). Synthetic state has empty inventory, six null hotbar cells, empty durability map. Results against future strict-origin expectation:

| Slot | Offered starter IDs | Desired zero-origin |
|---|---|---|
| main | none | match |
| ranged | dart_rifle | gap |
| tool1 | axe, pick, sickle | gap |
| tool2 | lasso, net_gun | gap |
| off | none | match |
| ammo | none | match |

Six free starter candidates across three slots; 3/6 slot checks match future empty ownership. This is an intended legacy contract (module header explicitly says always owned), NOT six existing bugs. create-game.ts a03d5d8a2cecab63ef4214ce0051a9a5c82acab3 setHotbarItem L2595–2604 and prior toolHolder fallback are separate entry points: future origin ownership must be checked consistently for manual selection, loadout preset/best/autoJob and actual gather/use, not only display. Preserve legitimate bought plain tools: loadout candidates currently skips plain bag rows of HOTBAR_TOOLS because starter already listed. Once starter privileges are disabled, that assumption must be revisited with owner. Existing unique tool equipTool in repair.ts 87e42258737e791c2d770619a2161341897e0706 requires UID row.

### Existing acquisition
- Village counter's tools key maps ONLY to hammer (market.ts 8e384d1ed94a9a5fe479d343eaeb486f314b60df STOCK_ITEM); not a general axe/pick/sickle store.
- Recipes acdc324eb89f1946ae919267e92c7b363640f05b: hammer 2 planks + 2 stone, no station; axe 3 wood + 4 scrap at workbench; pick 3 wood + 5 scrap at workbench. No sickle output recipe. Own initial workbench recipe costs 4 planks + 2 scrap and no station, but actual placement requirements remain unverified. Plank recipe 1 wood -> 2 planks. Theoretical own-workbench material totals for axe: 5 wood + 6 scrap; pick: 5 wood + 7 scrap (excluding other placement costs, hammer, labor and any pre-existing station). Not confirmed prices or available goods.
- Player stall purchase can sell exact item/UID if another owner stocked it (shops.ts 88c347b5b9cb719b8ee3b4ef451ebacd14d19a62). That alone does not guarantee a solo hero can purchase an axe. No exact live price claim; counter quotes depend on stock, reserves, treasury, time and bonuses, and no axe counter key exists.
- LEAD/ITEMS/07/COMBAT: agree an actual funded, reachable initial tool acquisition through existing system, explicit ownership for new origin, preserve legacy free starters. Do not introduce a second hotbar or give test-only items. Agent04 acceptance: actual wage/sale -> quote -> purchase or legitimate recipe -> bag/UID ownership -> equip -> one real harvest -> save/reload -> ownership and durability retained; also empty bag direct selector/preset/autoJob must not grant tools, while legacy path still works. This is planned acceptance, NOT run.
No full game/checkout/browser/tsc/device run this pass. No runtime code change. Suggestions #363: reuse existing market/recipes/ownership adapters, don't confuse hammer with axe access; test actual first tool before declaring first-hour complete.

## Follow-up: first ground acquisition and bag capacity (main 443eb3c376b14da3a3fd268474d470d8d068a8f0)
Existing walk-over pickup requires an actual pile, age >=0.7s, range <=1.3m, valid owner, bag space. Existing pickLog needs an actual lying felled log and accepts a give callback. Current create-game.ts cb6322515b3e1e87460d89fe5955268b3de8d762 creates drops during gather, and logs on felling; no initial guaranteed ground goods proved. Ground pickups are a viable reuse path if WORLD/ITEMS approve and place real reachable goods, not a guaranteed free source from an empty world. Solo save.ts b9cf11e80c6045b27a4669d0592633932f463505 explicitly serializes logs, not drops; 05 owns persistence policy, especially for future authored starter piles. Do not use temporary drop persistence as a guaranteed new-origin supply without actual save/rejoin test.

**Concrete helper defect:** pickup capacity guard tests same id regardless of grade/UID/durability, while addItem merges only plain rows. Exact drop-pickup.ts 4aad5211fec639f9432537ddf8eff923efd69c51, inventory.ts 197a6b11b721da4e3f4cf12d183c8f3f550edd24 plain/addItem, boss-pile.ts e6616108759e93639dd9285fe5a68bd76722dc41 pileOwner/mayPick executed in V8, mechanical TS erasure, synthetic state and bag cap. Original 9/11 desired outcomes, proposed one-predicate replacement 11/11. Two failing cases: full bag with graded or UID same-ID row allows separate plain stack (1 row -> 2, drop removed). Positive controls: empty bag, full bag with mergeable plain row, full unrelated row refusal, free slot, other owner, early/far refusal, exact pickup boundary, unique drop full. Five additional catalog-shaped comparisons (vegetables g0/g2/plain/free slot, unique axe) reproduce the same three failures in the same defect, proposed guard preserves all. These are isolated helper executions, not complete game/actual reachable drop proofs.

Owner-only replacement in pickupDrops:
```diff
-    if ((d.row || !state.inventory.some((r) => r.id === d.item)) && state.inventory.length >= env.bagCap()) {
+    if ((d.row || !state.inventory.some((r) => r.id === d.item && r.g === undefined && r.dur === undefined && r.uid === undefined)) && state.inventory.length >= env.bagCap()) {
```
Prefer sharing the exact inventory plain-row predicate if ITEMS decides to expose one; this literal is a minimal review proposal, not a parallel API. No production edit. Similar log give callback in create-game checks same id, so owner should audit capacity consistency there without assuming a live log failure. Actual Vitest opt-in regression authored f97711d1563579f3490a639fa05332b60e7f3786 (tests/agent04-pickup-capacity.test.ts); not executed on repo. Use TF_AGENT04_PICKUP=1 npx vitest run tests/agent04-pickup-capacity.test.ts on original and approved fix. Explicit fixture cap=1 for independent helper contract; actual bag cap/reachable inventory must be separately tested. Next actual runner and WORLD/ITEMS approved acquisition. No runtime/main/merge/deploy changes. Suggestions #363: capacity and merge semantics must agree, starter supply must survive rejoin without duplicating goods, do not replace existing system.

## Follow-up: selective ground/log pickup capacity integration (main 8b61fe446911681217ff4ada20ba146342016c2d)
Replayed actual create-game.ts cb6322515b3e1e87460d89fe5955268b3de8d762 L2308 give callback, logs-game.ts aac2757495b4532bb5d2738bf542400de52f0efd pickLog, logs.ts 98f6eb5a2200086fbe47503854ce4b597d36328d LOG_PHYS/logEnds/logDistance/logToPick and inventory.ts 197a6b11b721da4e3f4cf12d183c8f3f550edd24 plain/addItem, V8 with TS erasure, synthetic log and bag capacity callback. No mocked nearest-log or addItem body. Baseline 7/10 vs proposed 10/10. Full graded, UID, durability-only same-ID synthetic wood rows exceed capacity and consume log on old callback; candidate retains row and log and produces bag_full. Empty/plain merge/free slot/unrelated full/far/falling/near controls unchanged. Actual reachability of metadata-bearing wood in live play not established; same predicate mismatch as ground pickup, not three distinct live defects.

Owner-only review patch 137bb8d07baca827cf740cabda8fe81b64b27bb5, coord/replies/chatgpt/AGENT04-pickup-capacity-review.patch. Two exact 7-line context hunks, one replacement per file; original drop-pickup source unchanged. Combined prior ground 9/11->11/11 and log 7/10->10/10 = 16/21->21/21 isolated desired outcomes, not a new full suite. Original bytes recover by reversing each in-memory replacement. Run git apply --check from approved clean main-based integration worktree, apply only on ITEMS/WORLD/LEAD agreement, run opt-in pickup regression + existing items-ib1-drops, items-room-pickup, world-logs, items-ib2f-logs-ledger and private first-hour smoke. Rollback with git apply -R --check then git apply -R before further conflicting edits. No actual git apply or Vitest in current environment.

Market follow-up for 07: market.ts ebf96dd695c940a754b7ab4b944c65991214a39f villageTrade buy L385–406 checks stock/coins, then claimTx, debit, io.give, no visible bag-cap guard in that buy branch. create-game.ts L3670 give directly addItem. This is source observation only; confirm intended market capacity policy and outer dispatch/actual UI before reporting live defect. Do not attach an uncoordinated market patch. Existing sale requires real plain goods and funded village treasury; 07 owns economy. No new gameplay route claim. Suggestions #363: share plain-stack test and preserve refused log; prioritize approved private integration over further synthetic expansion. No main/runtime/merge/deploy.
