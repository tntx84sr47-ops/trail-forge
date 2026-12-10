# W2-07 ECON-FIRST-HOUR — stage 1 receipt (ITEMS, 2026-12-10)

Baseline: main after #1196. New world as the client creates it for a new player: `createGame({ seed: 42, worldV: 2, mapId: 'moontrail' })`.

## How it was run
- The run uses only the game's own commands: `move`/`look` (thumbstick walk, no teleport), `hotbar`, `action` (held), `closePanel`, `craftQueue`, `villageTrade`.
- Test: `tests/items-w207-first-hour.test.ts`, once in Family and once in Classic. Both modes gave the same receipt.
- `UPDATE_RECEIPT=1` writes the raw receipts to `docs/econ/first-hour-receipt-{family,classic}.json`.
  - Market prices follow the seasonal calendar (`Date.now()`), so each receipt is dated.
- The market step was also checked with real taps at 956x440 in `tests/e2e/items-w207-first-sale.spec.ts`.
  - Shots: `docs/shots/items-w207-sale-{en,ru}-956x440.png`.

## Receipt (game seconds, commands, purse)
| step | t, s | commands | purse | result |
|---|---|---|---|---|
| start | 0 | 0 | 150 | bag: wood 24, stone 12, fiber 16, hide 2, scrap 4, hammer 1; hotbar axe, pick, sickle, blowpipe, net, lasso |
| gather wood (one tree) | 9 | 86 | 150 | +18 wood |
| gather stone (one rock) | 22 | 246 | 150 | +10 stone |
| gather fiber (one bush) | 31 | 365 | 150 | +6 fiber |
| craft planks ×2 batches | 35 | 366 | 150 | +4 plank, −2 wood (+1 sawdust) |
| walk to Meadow (nearest village) | 115 | 1965 | 150 | 316 m, 80 s |
| sell 10 wood | 115 | — | 150 | **refused**: price 132 > treasury 80 («the village has no coins»); nothing moves |
| sell 5 wood | 115 | 1967 | 216 | +66, paid from Meadow's treasury (80 → 14) |
| replay that sale (same txId) | 115 | — | 216 | nothing paid, nothing taken |
| buy 2 food | 115 | 1969 | 201 | −15, +2 meat |

**Conservation:** coins over the whole world are 480 before and after (player 150 + villages 330). Items change only by:
- gathering;
- crafting;
- the villages' own food/hide production;
- the trade itself.

`ledgerDiff` comes back empty.

## Findings
1. **ITEMS — fixed in this stage:** the Market / Exchange window kept its old language after the RU/EN switch, even when reopened. Its redraw fingerprint (`e1Signature`) did not include the locale. It does now, and the e2e checks the RU text.
2. **WORLD — handed over (inbox):** the two nearest trees at spawn stand 2.6 m and 2.8 m from the camp signpost. The signpost's use radius is 3.2 m (`travel.ts`).
   - Standing next to those trees, the action button opens **Travel** instead of chopping.
   - A first-time player meets this on the very first tree.
3. **OWNER decision — not changed, no hidden rebalancing:** village treasuries are small next to the starting bag.
   - Facts:
     - The four treasuries hold 70–100 coins each, 330 in all.
     - The starting bag's raw goods are worth about 300 coins at the village prices.
     - The first 5-wood sale leaves Meadow with 14 coins.
     - In a 60-minute sim with nobody trading, no treasury earns a coin: the world's coins stay at 480.
   - So the market path to «first honest coins» dries up after one or two sales per village.
   - Options for the owner:
     - (a) villages earn slowly from their own production or caravans;
     - (b) bigger opening treasuries;
     - (c) the market fills a sale partly, up to what the treasury can pay. This is UX only: no new coins.
   - ITEMS recommends (c) now (stage 2, no balance change) plus (a) after owner review.
4. **Not checked in stage 1:**
   - the New Life origin (14-year-old hero, half a sack of potatoes, 0 coins);
   - grants, save and rejoin (with W2-05);
   - seasonal trade acceptance from #1054;
   - selling a crafted output for earned coins;
   - specialisations.

   These are the next stages.

## Stage 2 (2026-12-10): option (c) — a sale «up to» the treasury
- `villageTrade` takes an optional `upTo: true`.
  - With it, the village buys the largest part of the batch whose price fits its treasury (`sellFit` in shared/market.ts).
  - It pays coin for coin, keeps the rest in the bag, and says «The village paid for wood ×k of n: +X 🪙 — all it can pay now» (RU/EN, kid line).
  - If it cannot pay for even one unit, nothing changes (E0 contract).
- Without `upTo` the old all-or-nothing rule is unchanged (items-e0).
- The Market window sends `upTo` and shows the part on the button: ×10 wood at Meadow (treasury 80) reads «Sell ×6 · 79» instead of a dead «no coins».
- No new coins anywhere and no price change. Finding 3's options (a)/(b) still wait for the owner.
- Tests: `tests/items-w207-partial-sale.test.ts`; e2e `items-w207-first-sale` (real taps on ×10 → sells k, coin for coin).
