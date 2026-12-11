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
