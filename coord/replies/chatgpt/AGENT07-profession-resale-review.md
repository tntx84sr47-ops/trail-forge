# Agent07 ECON-PLAY stage5 — craft proceeds and held UID resale

Main inspected 0fd362e0eb1ac2a96e9cb4c12236347c5e46bf9f (per #181 current intake). Relevant market/economy/repair/resale/recipes blobs unchanged. Review only, ITEMS/LEAD owner.

## Actual isolated calculation
Exact fetched itemPrice/recipePrice/traderPayAt/resalePayAt/condShare/craftDistribution bodies, TS erasure, actual recipes/items/gear/economy JSON; itemMax stub=100 so durability is normalized percent (no sidegrade). No real character, rolls, gathering, crafting or transaction. Raw route: for each direct ingredient sell all quantity for 20 crafts once, no wish bonus, fresh independent market per item; crafted route: 20 unique sales with s=0..19, no recovery, full condition, expected grade payout using fixed mastery anchors 0/.5/1 and tier caps 2/3/4 (item cap4); no rank progression, bench wear, travel, labor, time, output auto-equip or byproducts. Values are expected receipts, not net profit.

| Item | Raw receipt | Novice | Mid | Master |
|---|---:|---:|---:|---:|
| hammer | 48 | 47.34 | 62.80 | 106.05 |
| axe | 101 | 130.04 | 164.96 | 266.89 |
| pick | 111 | 152.85 | 193.78 | 312.77 |
| bow | 78 | 88.42 | 112.72 | 183.78 |
| sling | 104 | 98.05 | 126.02 | 207.03 |
| repair_kit (plain) | 54 | 15 | 15 | 15 |

Repair kit no enabled quality/durable classification. completeRecipe calls addItem after craftOutput false. Plain trader baseValueOf defaults to 1 when ID missing from catalog; repair_kit absent from baseValue. This is a pricing-policy review, not necessarily a bug (utility may justify it). Do not raise prices without checking market/crafting loops. Prior stage4 catalog vs actual proceeds are distinct scales. No 4x currency conversion proposed.

400 resale price bound checks (5 unique IDs x 5 grades x 4 saturation values 0/10/60/120 x 4 normalized conditions 0/25/50/100), 0 violations of nonnegative and <=fresh/full receipt. Not a comprehensive monotonicity proof. At s60 ordinary hammer 3->1, axe 7->3, pick 9->4, bow5->2, sling6->3. Legendary full at s0/s60: hammer7/3, axe17/8, pick19/9, bow11/5, sling13/6. Existing grade economics meaningful; no new economy.

## Held UID resale contract defect
resale.ts blob 8cd5a3ec75157f35d4defda1374c4ea24de0bf1a header requires worn/held taken off before sale. repair.ts blob 87e42258737e791c2d770619a2161341897e0706 toolInstance looks for eq===1; craftOutput auto-holds first eligible bow (sets row.eq=1). Existing canResell ignores eq. sellUid removes held row and credits coin/claims tx. Existing tests/items-i7.test.ts blob 346b64c35e10fb30e26b165baa5a5d1fa8a97ac0 rejects worn boots (not in bag), not equivalent to held row in bag.

Actual V8 replay of exact canResell/sellUid bodies (TS-erased), mocked trader proximity/quote 5/transaction ledger/saturation collaborators, synthetic bow row. Base eq unset/0 succeeds, eq1 unexpectedly succeeds (row deleted, coin+5, tx claimed). Candidate adds row.eq !== 1 to canResell; unset/0 succeeds, eq1 refuses (row retained, zero coins/tx/saturation). 2/3 current, 3/3 candidate. No duplication claimed. Contract ambiguity: if owner intends automatic unhold on sale, reconcile comment/UI and hotbar explicitly instead. Do not add parallel lifecycle.

Proposed one-line owner patch:
```diff
-export const canResell = (row: InvStack | undefined): row is InvStack => !!row && row.uid !== undefined && row.id !== ('trade_pack' as ItemId);
+export const canResell = (row: InvStack | undefined): row is InvStack => !!row && row.uid !== undefined && row.eq !== 1 && row.id !== ('trade_pack' as ItemId);
```
Focused actual Vitest acceptance (unrun): extend items-i7 fixture with held bow UID, assert failure preserves coins, row/grade/dur/by, hotbar, txSeen and traderSat; use existing unhold command then retry same tx, assert single payment and removal, duplicate tx no-op; exercise auto-held crafted bow and ordinary unheld tools; check UI follows same canResell and no stale selection. No changes to price, grade or save shape.

## Handoff
Prior stage3 guard insufficient with partitions; stage4 candidate remains review-only. Agent04 real origin/sale route and Agent05 save remain owners. Next: authorize actual private checkout; reproduce held sale with real command and test UI. Compare raw vs craft using actual receipts, fully leveled profession, station durability and LP; avoid double-counting tool capital. Suggestions #363: fix existing held contract or explicitly approve different lifecycle; retain repair kit utility and consider catalog coverage separately; no arbitrary payout buff. No project Vitest, browser, CI or device run; no main/runtime/merge/deploy edits.

Source pins: economy.ts 27edf80a5ed1099070e95f992d2b88eefcef22b0; quality.ts 8e0549fd9530b3991f8bd4b6aec1f71e375f5d95; villages/catalog.ts 17aa2a78fd19249b4a94d4559106d14ed672673b; data/economy.json 5ccb3c869e0c8314eeac8c7efe6a243d96558df8; recipes.json acdc324eb89f1946ae919267e92c7b363640f05b; items.json 49b2f0449a0b4c87f5bf8db8597683343905cbf3; gear.json d536809812205fa388e2addbc4eaa8e880a89c4a.
