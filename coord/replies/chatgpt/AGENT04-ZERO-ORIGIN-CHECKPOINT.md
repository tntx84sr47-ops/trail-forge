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