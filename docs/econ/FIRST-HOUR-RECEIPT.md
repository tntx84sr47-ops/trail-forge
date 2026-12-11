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

## Stage 3 (2026-12-10): earned coins from a crafted good — and a bug it found
- **The run goes on.** After the wood sale and the food buy, it crafts a hammer (2 plank + 2 stone, no station, 2 s) from the session's planks and sells it as «tools».
- **Finding 4 (BUG, fixed).** No village could ever buy a hammer the player owned.
  - Since T-18, the start hammer and every crafted hammer are unique rows (uid + durability).
  - The market's take and its «you have» count saw plain rows only, so the sale failed with «need».
  - The only hammers a village could take back were the plain ones it had sold itself.
  - Fix in `shared/market-take.ts`: the market takes plain units first, then like-new tools.
    - Like-new means: Common grade, full durability, no refit, not the tool in hand.
    - The newest crafted hammer goes first, so the start hammer stays.
  - Graded (Fine and up), refitted and worn tools are still never sold at the plain price. They go to the exchange by UID (IQ4b), or get repaired first.
  - No price change.
  - The sold uid goes to `market.uidOut` (the last 32). The I2 ledger then counts it as a sale, not a lost item. The 50-seed fuzzer caught this on seeds 12 and 47 before the fix.
- **Receipt (seed 42, Family = Classic).**
  - Meadow's treasury is down to 29 after the wood sale. It refuses the hammer (quote 46), nothing moves (finding 3 again).
  - The next village that can pay is Forest, 376 m on (96 s of walking).
  - Forest pays 36 🪙 for the hammer. Its raw inputs (1 wood + 2 stone) would fetch 32 there.
  - So crafting adds about 12 % for 2 s of work.
  - The whole session is now 213 s of game time, coins conserved (ledger).
- **Not checked.** The New Life origin (14-year-old hero, half a sack of potatoes, 0 coins) does not exist in the code yet: no origin, item or text for it in `shared/`, `client/` or `data/`. It stays on the list for when the story lane adds it.
- **Open (ITEMS, next).** A hammer bought from a village arrives as a plain unit with no durability record, while a crafted one is a unique row. Unifying the two is a save-migration question, so it is left as is.
- **Tests.**
  - `tests/items-w207-market-take.test.ts`: rules, order, all-or-nothing, and a Fine hammer refused while a crafted one sells.
  - `tests/items-w207-first-hour.test.ts`: craft → sell at the next funded village.
  - e2e `items-w207-craft-sale`: real tap. Shot `docs/shots/items-w207-tools-en-956x440.png`.

## Stage 4 (2026-12-11): save / load and rejoin — and a data-loss bug
- **Finding 5 (BUG, fixed).** In a solo game, every reload reset ALL villages.
  - What reset: treasury, stock, food, relations and project progress.
  - Who was hit:
    - Every phone loads its autosave through `importSave` at start (client/src/save/idb.ts).
    - In world v2 it happened from the first minute: Forest starts with `project: null`.
    - In v1 it started as soon as any village finished a project.
  - Cause: the save guard (I10, `shared/migrate/items-save-guard.ts`) took a null `project` for a broken village, then regenerated every village from the seed. It also compared v2 saves against a v1 world.
  - Side effect: the reset treasuries were free coins. Reload, and Meadow has its 80 again.
  - Fix:
    - Null is accepted exactly where the type allows it: `VillageState.project`, `NpcState.cargo`. A caravan's cargo stays strict.
    - A v2 save is checked against a v2 world.
    - Broken villages (stock not a record, a string for a project) still regenerate.
  - Proof: the new e2e `items-w207-reload` fails without the fix (treasury 14 → 80 after the reload) and passes with it.
- **Receipt (tests/items-w207-save-rejoin.test.ts), Family and Classic.** After the first hour's trades (partial wood sale, crafted hammer sold, food bought), the solo save code keeps the following:
  - every coin, unit and uid (ledger equal);
  - treasuries and village stock;
  - the replay guard: the same three txIds after the load pay nothing;
  - a plank craft queued before the save, which finishes once (1 wood, 2 planks);
  - the item counter: a hammer crafted after the load gets a new uid, never a sold one.
- **The room path (room snapshot → new room, the hub's restart).**
  - Dad's and the kid's purses and bags are kept.
  - The kid's purse is untouched while they are offline and dad trades.
  - Replays by either after the restart pay nothing.
  - The I2 invariants are clean.
- Not here: grants (W2-05/FIN-4 own saves of older builds and the two-phone path).

## Stage 5 (2026-12-11): the harvest festival market, real trades (packet step 4) — and a money loop
- **Finding 6 (BUG, fixed): a buy→sell loop at the harvest festival.**
  - G192 put the harvest multipliers (food / fiber: buy ×0.9, sell ×1.08) on top of the trader skill bonus.
  - That broke the rule the market rests on: skill bonuses stay under the spread, so a buy→sell loop never profits.
  - In play (real `villageTrade` commands, 20 September, v2):
    - trader rank 1 bought 10 food at Ridge and sold them straight back for **+3**;
    - rank 3 did it for **+17**;
    - the cycle repeats as long as the treasury lasts.
  - Off-season and without the skill, every cycle loses.
  - #1054 (Agent07) had found the same loop on a synthetic grid. It proposed two mutually exclusive fixes: stage10 «unit» and stage11 «aggregate fixed-point».
- **ITEMS decision: neither.** A narrower rule instead.
  - The festival is a free trader bonus that does not stack with the skill. A trade gets the better of the two:
    - selling: max(skill, +8 %);
    - buying: max(skill, −10 %).
  - Both stay ≤ `MAX_MARKET_BONUS` (10.8 %) < spread. So the old proof holds in harvest too, for any partition, any skill, and a respec between the buy and the sale.
  - Code: `festivalBonus` / `buyNow` / `sellNow` in shared/market.ts.
  - The trade, the market rows and the ×n buttons all use them now. Before, the ×n buttons showed the plain price while the trade charged the festival price.
- **What it changes (no hidden rebalancing).**
  - Off-season, and wood / stone / hide / tools / goods all year: nothing.
  - A member without the trader skill keeps the festival prices: 99.9 % of the old sum over 108 sales, at most ±1 coin of rounding a trade.
  - A skilled trader in harvest gets their normal skilled prices, never less than off-season. Before, they also got the festival bonus on top. The old rank-3 harvest sale paid 8 % more than now: that 8 % is exactly the loop.
  - Why not stage10 / stage11: their own grid shows bigger price moves.
    - stage10: up to +78 on a buy and −77 on a sale;
    - stage11: up to −99 on a sale.
    - stage11 also needs a fixed-point reference.
    - A reference-cap variant tried here first also had a problem: it would have paid skilled harvest sellers **less than off-season** (−7 %). The festival must not punish the skill.
- **Also fixed: the Sell button near a full stall.**
  - The stall's stock is fractional (the village produces), and the button checked `stock + n ≤ cap`, so it went dead.
  - The trade itself already took what fits. The button now offers that part («Sell ×4»), or «—» when the stall is full.
- **Acceptance** (`tests/items-w207-seasonal.test.ts`, 6 tests):
  - Over 1000 real buy→sell cycles: 4 villages × food / fiber × stock 5–40 × 1–20 units × bulk / singles / halves on both sides × rank 0 / 1 / 3 and a 3→0 respec. Best net ≤ 0.
  - With the old formula the same test fails at once: +17, Forest, rank 3.
  - Off-season prices are equal to before.
  - The calendar edge works: the minute before harvest has plain prices, the first harvest minute has festival prices.
  - A guard: the LIVEOPS multipliers must stay ≤ MAX_MARKET_BONUS.
  - e2e `items-w207-harvest`: real taps, Ridge, rank 3, buy ×5 → sell ×5. Each button showed exactly what was charged or paid, and the round trip lost coins. Shot `docs/shots/items-w207-harvest-en-956x440.png`.

## Stage 6 — processing chains: is there a counter → craft → trader loop? (W2-07 s6)

- **Method** (`tests/items-w207-chains.test.ts`, receipt `docs/econ/chains-receipt.json`, `UPDATE_RECEIPT=1` rewrites it).
  - Every recipe whose inputs some village counter sells. Inputs are costed at the cheapest counter or recipe, recursively, with the maximum trader skill bonus.
  - The output is sold to a fresh wandering trader on its wish of the day, a batch of 10 (each unit sold lowers the next price).
  - Two stock levels: a new world as it is, and a deep flood (×20 the stall cap).
  - Two grades: plain, and Legendary (full mastery).
- **Findings.**
  - **New world, any grade: no loop.** The best chain (jerky) returns a third of its inputs.
  - **Raw goods: counter → trader never pays**, at either stock level (E12 floor).
  - **Exchange NPC bids** stay under the same village's counter.
  - **Real commands**: fibre bought at the counter → cloth → sold to a trader loses coins.
  - **Deep flood, plain: arrows +2 coins per 10** (less than gathering the same time). Bounded, no fix.
  - **Deep flood, Legendary: waxed boots +30 per 10.** This is the designed reward for mastery, throttled by the trader's saturation (`TRADER_HALF_UNITS` 60, recovers in 600 s). No fix: changing it would be rebalancing.
  - The test holds these as ceilings (≤ 0 / ≤ 2 / ≤ 35 per 10), so a change that makes a loop bigger fails.
- **Owner finding (value, not a loop): village raw prices collapse after 1–2 h.**
  - Villages build storage, so the stall cap grows by design, and they fill it themselves.
  - Five wood sold at a village:

    | min | Lakeside stall / wood / pays | Meadow | Ridge | Forest |
    |---|---|---|---|---|
    | 0 | 40 / 4 / 52 | 40 / 4 / 66 | 40 / 6 / 52 | 50 / 12 / 39 |
    | 30 | 280 / 10 / 51 | 200 / 4 / 66 | 40 / 13 / 48 | 130 / 32 / 16 |
    | 60 | 330 / 42 / 16 | 280 / 44 / 18 | 170 / 53 / 13 | 260 / 172 / 3 |
    | 120 | 350 / 194 / 4 | 340 / 196 / 5 | 330 / 330 / 4 | 350 / 350 / 3 |

  - Treasuries stay at 100 / 80 / 70 / 80. After two idle hours a family's wood is worth almost nothing at villages; traders and the exchange still pay.
  - Owner decision: cap village self-production, raise village demand, or keep it (gathering for money ends early; building and trading routes matter).

## Stage 7 — the first hour on the integrated build (W2-07 s7, packet step 6)

- **How.** The live main build at 956x440 touch (SwiftShader), default world and `?world=2`, no test shortcuts until the village. Real stick, swipe, held Action and taps.
- **What works.**
  - The four tutorial hints (stick → look → Action → Bag) each advance on the real input.
  - The first tree falls and drops wood, but only after holding Action for about 28 s.
  - The «Can craft / Goal» cloud is correct: Tent asks for 6 planks + 4 cloth, so 0/6 and 0/4 is right with a raw-goods starting bag.
  - The quest pin shows the prologue and its distance.
- **Dead end found and fixed (ITEMS).**
  - In a village there was no visible way to sell.
  - The market opened only from ☰ Menu → **Trade** → Market (33 menu entries). The one hint, a 4.5 s toast shown once per session, said «Menu → Market», which skips the Trade tab.
  - Now «🪙 Market / 🪙 Рынок» is the first button in the village near-action column (with Post / Board / Sawmill / Workshops). It shows while you stand in a village and no window is open.
  - The toast names it: «Village market: tap 🪙 Market on the left».
  - Code: `client/src/ui/panels/items-market-chip.ts`, mounted in items-ui.ts.
- **Acceptance** (`tests/e2e/items-w207-market-chip.spec.ts`; Family EN on the default world and Classic RU on Moontrail):
  1. Outside the village there is no button.
  2. Walk in: the toast names the button, and the button appears in the column.
  3. A real tap opens the market. The button is not covered, as checked with elementFromPoint.
  4. Selling ×5 wood is paid coin for coin from the treasury.
  5. The market's own Close brings the button back.
  6. Walking out removes it.
  - Shots: `docs/shots/items-w207-market-chip-{en,ru}-956x440.png`.
- **Seen, other lanes (not changed here).**
  - The «Ride» / «Trader 100%» bubbles sit over the right quest chip («Lead Blizzard · 1/3») and the minimap edge (#06 HUD).
  - The coin pill says «150 coins» in RU.
  - The near-action column covers the woodcutter rank and the action-progress label on the left in villages. This was already so with Post / Board.

## Stage 8 — the route replayed and handed over (W2-07 s8, packet step 7)
- `tests/items-w207-route.test.ts`: the whole first-hour route in one run after every fix (gather → planks → partial sale at the shown price → food at the shown price → crafted hammer sold, start hammer kept → save/load → every trade replayed pays nothing → a third village). Family and Classic, off-season and harvest. One ledger: no coin made or lost, uids unique. 4 tests, green; no new defect.
- Handoff for #01: `docs/econ/W2-07-HANDOFF.md`.
