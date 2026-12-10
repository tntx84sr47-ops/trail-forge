# Agent07 ECON-PLAY — seasonal quote composition review

Base b903efc6881042032a19db774103d8d63c796348; review only, ITEMS/LEAD + LIVEOPS own market/calendar. No production changes.

## Evidence
Source blobs: market.ts ebf96dd695c940a754b7ab4b944c65991214a39f; villages/catalog.ts 17aa2a78fd19249b4a94d4559106d14ed672673b; trade-route.ts 87e5b169062dc71f49a3b076e1491d8b68521f35; economy.ts 27edf80a5ed1099070e95f992d2b88eefcef22b0; liveops/seasonal-market.ts a615fb9a79c3c612e755f1c3301be3d153ab9ba2; resale.ts 8cd5a3ec75157f35d4defda1374c4ea24de0bf1a; data/economy.json 5ccb3c869e0c8314eeac8c7efe6a243d96558df8; data/villages.json 1668f6457592ae51910f292dd0c6d224be5974ce.

Actual isolated V8 execution: fetched buyQuote, sellQuote, midAt, priceFor, regionalMul, traderPayAt, traderPay, resalePayAt, seasonalQuoteMul, applySeasonalQuote with mechanical TS erasure. Actual JSON values supplied; costValue substituted exact food/fiber input values (meat 1.6, fiber 3/4), condShare=1 for Standard full condition, no game-state/seasonal calendar calls. No Vitest, browser, server, device or live player transaction.

Grid: five specified villages (lakeside, ridge, meadow, forest, florida-coast), food/fiber, initial stock [10,20,30,40,60,80,120,200], n [1,3,5,10,20] where n<=stock, independent buy and sell bonus [0,.05,.1,.108], harvest false/true. Synthetic stock does not guarantee reserves, village capacity, proximity, funding, availability or actual skill progression. Same batch amount, instant quote before/after with stock exactly reduced by n. Trader upper bound assumes fresh market and all units matching daily wish. First same-bonus sweep 3120 cases; expanded independent-bonus sweep 12480 cases (includes earlier cases, do not add counts).

| Comparison | Current | Proposed |
|---|---:|---:|
| Same-village positive profit | 2325 | 0 |
| Fresh wish trader positive profit | 288 | 0 |
| Ordinary non-harvest quote changes | — | 0 |
| Harvest buy changes | — | 1056 |
| Harvest sell changes | — | 3348 |

Counts overlap and are quote scenarios, not independent exploits or actual transactions. Example lakeside food stock40 n5 both bonus .108: ordinary buy33 sell31; harvest buy30 sell33; proposed buy30 sell30. Extreme 69-coin quote example ridge stock20 n20 ignores village reserves and is not asserted reachable. Calendar activation, mixed batch sizes, repeated routes, cross-season price movement and real wallet/treasury conservation require further acceptance.

Root cause: buyQuote enforces old floor before seasonal 0.9 discount; sell multiplier 1.08 composes with maximum market bonus, so separate spread guards are not sufficient.

## Proposed helper sketch (owner review, NOT applied)
Reuse market.ts dependencies and existing seasonal clock. Compute final floor after discount, then cap the same-village sell quote by the cheapest allowed repurchase of the same batch at restored stock. Return both in UI and command paths. Pseudocode uses existing types; no new pricing table.

```ts
function seasonalBuy(m: VillageMarket, key: TradeKey, n: number, bonus: number, buyMul: number): number {
  const id = STOCK_ITEM[key];
  const floor = Math.max(traderPay(id,n,n), resalePayAt({id,g:0},0)*n)+1;
  return Math.max(floor, applySeasonalQuote(buyQuote(m,key,n,bonus),buyMul));
}
function seasonalSell(m: VillageMarket, key: TradeKey, n: number, bonus: number, buyMul: number, sellMul: number): number {
  const restored = {...m, stock:{...m.stock,[key]:m.stock[key]+n}};
  return Math.min(
    applySeasonalQuote(sellQuote(m,key,n,bonus),sellMul),
    seasonalBuy(restored,key,n,MAX_MARKET_BONUS,buyMul)
  );
}
```
Use only for harvest-adjusted food/fiber initially (otherwise preserve existing semantics). The tested sketch was applied with all multipliers including 1 for the two harvest keys; no ordinary quote changes in grid. Both multipliers must use same timestamp and map. No arbitrary discount removal, cross-village equalization, or market reset. Keep same-batch zero-profit boundary, not guaranteed positive margin for every seller. Owner may prefer strict one-coin spread; that would change balance and was not tested.

Integration points: marketRows and villageTrade; inspect other consumers of buyQuote/sellQuote before any rollout (pack routes intentionally use separate pricing); if a UI row represents one unit, multi-unit total still must derive server quote for actual amount. Keep validation and claimTx order. Avoid editing main or workflow.

## Proposed real verification (unrun)
- Extend existing E1 pricing tests with both seasonal multipliers and both bonuses (including cart sale bonus), assert buy>=reverse sell, and buy>fresh traderPay. Pin same date/map.
- Run actual RoomSim commands at a village with surplus beyond reserve and enough treasury/player coins; capture pre/post snapshots, stock/coin invariants, actual expected payout, duplicate tx.
- Check harvest disabled, normal prices unchanged; compare HUD quote and actual command; preserve valid regional arbitrage with transport, not same-village round-trip.
- Add split-buy/bulk-sell and bulk-buy/split-sell, mismatched client clock, harvest boundary, per-command rounding, reserve/cap, fee/skill/quest reward, and all other existing pricing routes. Do not assert this sketch fixes all trading strategies.

## Bag capacity follow-up
Existing weight.ts explicitly preserves overweight cargo (Family floor .75 speed); this is intentional, distinct from slot count. create-game.ts bagCap uses level/skills/gear; gathering checks row count, but craftOutput appends unique rows and craftCancel refunds via addItem without a cap. No runtime overflow test here. Do not conflate kg with bag slots. Proposed ITEMS acceptance: craft at nearly full bag; durable batch/stack merge; fill bag while craft is pending; cancel with full bag; save/reload overcap; no items dropped or grade lost; verify all rows remain visible/recoverable. Need owner policy: preserve overflow with explicit UI indication, or retain output pending/claimable through existing system. Never discard paid inputs or outputs. Separate from seasonal quote guard.

Suggestions #363: one final authority for seasonal quotes consumed by UI/server, rather than independent discounts; test price composition not isolated multiplier only. ITEMS/LEAD review; LIVEOPS calendar evidence; Agent04 real route. Rollback review doc only; no runtime changes.
