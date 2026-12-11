# Agent07 ECON-PLAY — mixed batch pricing, recipe value and handoff

Base b903efc6881042032a19db774103d8d63c796348. Supersedes the *sufficiency* claim of the stage3 same-batch helper; do not integrate stage3 alone. ITEMS/LEAD/LIVEOPS review. No runtime modifications.

## Actual evidence
Mechanically erased TS of exact quote/catalog/recipe price functions from pinned stage3 sources, plus actual data/recipes.json. Full itemPrice + recipePrice used this time rather than costValue stub; condition share=1 for full condition. Existing market key mapping verified: food->meat, fiber->fiber. Quote comparison only, not actual commands. Five villages, food/fiber, stock [20,40,60,80,120,200], n [3,5,10,20] with n<stock, independent partitions [n], n singles, halves, chunks of 3 plus remainder (deduplicated), both bonuses .108, harvest false/true. Each partition changes stock after each quote. No reserve/fund/availability/calendar verification.

| Model | Normal cases | Normal positive | Harvest cases | Harvest positive |
|---|---:|---:|---:|---:|
| Stage3 guard | 3260 | 0 | 3260 | 283 |
| Per-unit candidate | 3260 | 0 | 3260 | 0 |

Max stage3 harvest profit 10 coins in grid. Example lakeside food stock20, buy5 for63, sell five singles for67; per-unit candidate buy67, sell67. Stock is synthetic, not claimed reachable with village reserve. This demonstrates a flaw in the prior proposed helper, not a new production exploit count.

## Candidate additive quote approach (unapplied)
For adjusted harvest keys only, use existing buy/sell functions for one unit, guard each seasonal quote after discount and cap each single sell by the maximum-bonus reverse buy. Sum integer marginal prices over actual stock changes, so splitting an equal set of marginal units cannot alter cost/payout. For normal market retain existing quote semantics (per-unit rounding would change normal prices and was not evaluated for balance).

```ts
// Sketch; stage3 seasonalBuy/Sell are the existing review helpers, not new APIs.
function harvestBuy(m: VillageMarket, key: TradeKey, n: number, bonus: number, buyMul: number): number {
  let total = 0;
  for (let i=0; i<n; i++) {
    const at = {...m, stock:{...m.stock,[key]:m.stock[key]-i}};
    total += seasonalBuy(at,key,1,bonus,buyMul);
  }
  return total;
}
function harvestSell(m: VillageMarket, key: TradeKey, n: number, bonus: number, buyMul: number, sellMul: number): number {
  let total = 0;
  for (let i=0; i<n; i++) {
    const at = {...m, stock:{...m.stock,[key]:m.stock[key]+i}};
    total += seasonalSell(at,key,1,bonus,buyMul,sellMul);
  }
  return total;
}
```
Mathematical invariant: for a given stock transition q->q-1, reverse price <= cheapest buy price at q. Sum across any partition with unchanged harvest status and same market. Stronger trader bound requires per-unit buy floor strictly above fresh max trader payout for one unit; the existing stage3 helper does that, but the mixed sweep only counted same-village round trips. Need explicit actual trader sweep, bonus cap reachability, split rounding, calendar rollover, caps/treasury, authority/UI and performance before adoption. A less disruptive cumulative potential function with consistent rounding is a possible owner alternative; not tested. No changes to existing trader saturation/market systems.

## Catalog audit (actual recipe/value math, no transaction)
itemPrice is catalog COIN_PER_VALUE=4, whereas resale uses itemPrice/4 * .9 * grade * condition / saturation. Full condition, s=0, five grade quotes:
| Recipe | Direct catalog inputs | Output count | Catalog per output | Unique resale g0/g1/g2/g3/g4 | nominal seconds |
|---|---:|---:|---:|---|---:|
| plank | 4 | 2 | 2.2 | 0/0/0/0/1 | 2 |
| rope | 9 | 1 | 10.8 | 2/2/3/4/5 | 1.5 |
| leather | 14 | 1 | 16 | 3/4/5/6/7 | 3 |
| sling | 26.8 | 1 | 26.8 | 6/7/8/10/13 | 3 |
| bow | 24 | 1 | 24 | 5/6/7/9/11 | 4 |
| hammer | 14.4 | 1 | 14.4 | 3/3/4/5/7 | 2 |
| axe | 34.4 | 1 | 34.4 | 7/9/11/13/17 | 3 |
| pick | 40 | 1 | 40 | 9/10/13/15/19 | 3 |
| repair_kit | 14.6 | 1 | 14.6 | 3/3/4/5/7 | 2 |

Catalog input value is not actual acquisition cost or cash opportunity cost. The unique resale function does not establish sellability of plain stack goods (plank, rope, leather); verify actual instance path. Plain trader uses baseValueOf, a 10-unit wish allowance per trader/day, shared saturation, minimum one-coin total. Do not set arbitrary new prices. Next acceptance: compare actual gathered raw proceeds versus same consumed materials crafted at each grade; report time, LP, tool wear, condition, actual sale, byproducts, seed and grade frequency, treasury/faucet separately. For purchased inputs use actual buy quotes; track sale tax/market saturation; never equate catalog with wallet. Stage1 first coin remains synthetic, Agent04 route pending; Agent05 owns persistence. Avoid competing economy system.

## Status
12480 stage3 same-batch cases and 6520 new partition cases are different grids, not a single comprehensive certification. Stage3 alone fails mixed partitions; stage4 per-unit candidate passes this grid only. No project Vitest, build, browser or actual device. Main and production unchanged. Suggestions #363: use additive marginal prices only if owner approves altered harvest batch rounding; preserve regional arbitrage, test real raw vs craft earnings before changing balance. 
