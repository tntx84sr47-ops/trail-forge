# ECONOMY — PROGRESSION-2 (ITEMS I1 / B2)

Model: `shared/progression.ts`, exact copy of the ChatGPT candidate `PROGRESSION-2-CURVES.patch` (b9f0df4), **not** the old linear 36103bcb.
XP cost at level L: L=1 → 40; L≥2 → 36+18L+(L−2)(L−1)/2 (convex). Power m(L,k)=(L−1)/(L−1+k) (diminishing, bounded). **No level ceiling.**

Wired: `gainXp` (via `gainXpP2`), `levelStats()` (the one export combat reads), gather speed/yield (`gather.ts`), animal damage, breath,
carry capacity (`70+45·m45`, bounded +45 kg; base raised 35→70 in B3 so the starting kit is not overloaded), skill points (never more than still learnable), save/room migration (`normalizeAllExperience`,
all members incl. offline slices), HUD rounding. No refill on level-up: current HP/stamina/LP keep their value plus the growth of the maximum.

## Old (linear, cap 30) → new, by level

| Level | XP to next | lifetime XP | max HP | max stamina/LP | bag slots | gather speed | gather yield | animal dmg | breath s |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 40 | 0 | 100 → 100.0 | 100 → 100.0 | 16 → 16 | 1.00 → 1.00 | 1.00 → 1.00 | 1.00 → 1.00 | 20 → 20.0 |
| 5 | 132 | 314 | 140 → 173.3 | 140 → 153.3 | 18 → 18 | 1.12 → 1.16 | 1.08 → 1.07 | 1.12 → 1.08 | 22 → 23.3 |
| 15 | 397 | 2744 | 240 → 292.5 | 240 → 240.0 | 23 → 23 | 1.42 → 1.47 | 1.28 → 1.20 | 1.42 → 1.24 | 27 → 29.5 |
| 30 | 982 | 12514 | 390 → 390.0 | 390 → 310.9 | 30 → 28 | 1.87 → 1.78 | 1.58 → 1.35 | 1.87 → 1.39 | 34.5 → 35.7 |
| 50 | 2112 | 42224 | 390 → 459.3 | 390 → 361.3 | 30 → 32 | 1.87 → 2.04 | 1.58 → 1.47 | 1.87 → 1.52 | 34.5 → 40.9 |
| 150 | 13762 | 746774 | 390 → 568.3 | 390 → 440.6 | 30 → 40 | 1.87 → 2.54 | 1.58 → 1.73 | 1.87 → 1.77 | 34.5 → 50.7 |
| 300 | 49987 | 5228599 | 390 → 606.0 | 390 → 468.0 | 30 → 43 | 1.87 → 2.74 | 1.58 → 1.84 | 1.87 → 1.87 | 34.5 → 54.8 |
| 1000 | 516537 | 174695449 | 390 → 636.0 | 390 → 489.9 | 30 → 46 | 1.87 → 2.91 | 1.58 → 1.95 | 1.87 → 1.96 | 34.5 → 58.3 |

**Disclosed changes for existing players (owner decision needed if unwanted):** at level 30 max stamina/LP drop 390 → 310.9 and bag slots 30 → 28
(nothing is lost: over-cap items stay, you just cannot add more until the cap grows); level-30 gather yield 1.58 → 1.35, animal damage 1.87 → 1.39.
COMBAT reads `levelStats().maxStamina` for melee (strike.ts): level-30 melee factor 3.9 → 3.1, level 150 → 4.4.

## Cohort simulation (measured in the real game loop, `tests/items-b2.test.ts`)
Wood chopping with the basic axe, labor isolated, 60 s per cohort:

| Cohort | XP/h | wood/h | hours to next level |
|---|---|---|---|
| novice L1 | 4560 | 4560 | 0.01 |
| novice L5 | 5220 | 5520 | 0.03 |
| mid L15 | 6600 | 7920 | 0.06 |
| mid L30 | 7980 | 10680 | 0.12 |
| endgame L150 | 11400 | 19680 | 1.21 |

Chopping-only 1 → 150 ≈ 77 h (no promise; real play mixes activities, labor points and travel). Level 150 out-produces level 1 ≈ 4.3× on
wood at equal node supply (WORLD regeneration must be modelled before final density). PvP level-only factors (`pvpHp`, `pvpDamage`) exist in
the model but are **not wired** (no live PvP); limit 2.7× from levels alone, 150 → 2.23×.

## B3 — resource nodes and carry weight (T-28 rest)

Code: `shared/gather.ts` (pure: `nodeTier`, `regionYield`, `tierGate`, `weakSpotAngle`, `weakSpotHint`; hook `nodeCycle`), `shared/weight.ts` (`playerLoad`),
HUD `client/src/ui/panels/items-weight.ts`. Tests `tests/items-b3.test.ts`, e2e `tests/e2e/items-b3.spec.ts`.

| Rule | Value |
|---|---|
| Node tier | tree / fiber / stone / carcass 1, scrap 2; stone and scrap on the ridge +1 |
| Tool below node tier by 1 | work at ×0.5, one toast per work session |
| Tool below by 2+ | Classic/Hardcore: blocked (toast "needs tier N", node untouched); Family: ×0.5, never blocked |
| Weak spot | per node, deterministic from its id; standing within ±35° of it: speed ×1.25, yield ×1.5; HUD chip under the aim dot says "on" or which way to walk |
| Regional yield | read from `data/world-map.json` regions via `regionAt` (bonuses only): forest trees ×1.25, ridge stone ×1.3 / scrap ×1.25, meadow fiber ×1.25, lake fiber ×1.1, lighthouse fiber ×1.15 / scrap ×1.1 |
| Carry capacity | base 35 → **70 kg** (+45·m(L,45) by level, + bag). The starting kit weighs ≈ 56 kg, so at 35 kg every new player started overloaded and walked at 70 % speed |
| Load toasts | "Heavy" at > 80 %, "Overloaded" at > 100 %, once when the load grows; no toast when it shrinks |
| Load bar | under the vitals (top-left); shown from 50 % load; text label "heavy" / "overloaded", not only colour |

## B4 — item UI (grade frames, durability, repair, compare, odds & level, graded transfer)

Art: ChatGPT T-34 candidate `review/chatgpt-t34-equipment-art` b68c9779 — `client/public/art/items/equipment-quality.svg` taken as is (5×4 sprite;
grade also drawn as 1–5 rivets). Its `equipment-art.ts` was not taken: labels come from i18n `grade.N`, max durability from `itemMax`.
Code: `client/src/ui/panels/items-art.ts` (icons 24/32/48 px, grade chip with the grade NAME, "Broken" label + strike, durability bar),
`items-ui.ts` (bag card extras, compare, odds & level overlay), `repair-panel.ts` (quote → confirm → `repairItem` with a fresh txId).
Exchange / family store (`e1-ui.ts`): unique instances are listed separately with frame + grade + condition; the partner sees a display
snapshot (`Offer.view`) before confirming; the swap itself moves the real row by uid.

| Screen | Shots (956×440) |
|---|---|
| Bag with frames (grades 0–4, broken) | `docs/shots/items-b4-frames-en/ru-956x440.png` |
| Repair quote | `items-b4-repair-en/ru-956x440.png` |
| Compare | `items-b4-compare-en/ru-956x440.png` |
| Odds & level | `items-b4-odds-en/ru-956x440.png` |
| Two phones, graded pick handed over | `items-b4-transfer-A/B-956x440.png` |

## E0 — funded village treasury (owner P0)

A village pays sales and pack deliveries only from `stock.coins` (closed economy: nothing is minted). `villageTrade` sell and
`packDeliver` quote the payment and check `villageCanPay` BEFORE `io.take`, `claimTx` or deleting the pack: an unfunded request
changes nothing (player coins, goods, pack, village stock/coins, relations, tx), shows `toast.market_no_coins` ("the village has N 🪙")
and returns `need`; the same txId succeeds later once the village has earned the money; exact funds pass; a replay applies once.
`packRoutes` marks `funded` and ranks funded routes first; the market shows the treasury and "no coins" on sell buttons it cannot pay.
Tests `tests/items-e0.test.ts`, e2e `tests/e2e/items-e0.spec.ts`, shot `docs/shots/items-e0-unfunded-956x440.png`.

## E1 — generous carry (owner ECONOMY-2)

Replaces the B3 provisional 70 kg base. `shared/weight.ts`: capacity points 150/165/195/240/320/410/500 kg at L1/5/15/30/60/100/150,
linear between points, beyond L150 `+150·m(L−149,150)` (bounded +150). Bag: +60 kg per tier (1–5), × grade/condition multiplier
(top bag tier 5 Legendary = +366, total 866 kg at L150). Weights: wood .8, stone 1, fiber .1, plank .65, ingot 1.2 (+ saddle 6, repair kit .8;
every `data/items.json` id has an explicit weight, checked by `tests/items-e1.test.ts`). No slowdown up to 100 %, then down to .55 at
150 %; Family floor .75. Load toasts: "heavy" at > 80 % (bag almost full, no slowdown), "overloaded" at > 100 %. Legacy cargo above the
limit is kept (only slower). Transport/stores tiers from ECONOMY-2 are not in this stage.

## I2 — invariant checker and fuzzer

`shared/invariants.ts` is a read-only pass over every place an item or coin can be: member bags (active + slices), worn gear,
materials paid into queued crafts, crates (`builds[].store`), parcels, the family store (items, unique rows, coins), ground drops,
trade packs and village stock/treasury. `checkInvariants(state)` reports: a uid seen twice (`dup_uid`), a unique row with qty ≠ 1,
durability outside [0, max], a stack with non-finite or ≤ 0 qty, negative coins, worn gear shared by two members or quality without
an item. `ledger(state)` totals units per item id (plain qty + 1 per unique row), uid → item|grade|maker, and all coins;
`ledgerDiff(before, after)` of a pure move must be empty (a new uid may appear only when a plain durable stack becomes instances,
which the unit count proves). `holdings(state, pid)` fingerprints what one member owns. Live rooms: `GET /tf-test/invariants?room`
(TF_TEST=1 only).

`tests/items-fuzz.test.ts`: 50 seeds × 220 steps (every 5th seed Classic, the rest Family), two members (adult + child) at a village
with a family crate and a workbench: drop/pick-up, crate put/take (plain + uid), equip/unequip/equipUid/equipTool, exchange
open/offer/confirm/cancel, family put/take (plain, coins, uid), parcels send/claim, village buy/sell, pack buy/deliver (with travel),
repair (after random wear), craft queue/cancel, bag moves, disconnect/rejoin, save/load into a new room, and replays of applied txIds.
After every step: no structural issue; pure moves conserve every unit, uid and coin; a command by one member never changes another
member's bag, worn gear or coins (except a confirmed exchange); a replayed txId changes nothing; save/load keeps ledger and holdings.

Found and fixed (regressions in `tests/items-i2.test.ts`):
1. **Worn gear was one set for the whole room.** `equipment`/`equipQ` were not per-member fields, so the child's boots landed in
   whichever member's fields were on top and the father could unequip them into his bag. Now they are in `SLICE_KEYS`; old rooms keep
   the shared set with the member on top and everyone else starts with nothing worn (`sliceWorn`, idempotent; nothing deleted).
2. **Parcel postage vanished** (2 coins burned per parcel). It now pays the village treasury, so coins are conserved.

## E05 — funded order book core (ECONOMY-2 exchange pilot)

`shared/orderbook.ts`, state in `state.market.book` (saved with the world). Pilot: wood / stone / ingot (plain rows) at two hubs,
`exchangeHubs(state)` = the first village of each of the first two distinct regions. The server owns all prices; a client sends only a limit.

| Rule | Implementation |
|---|---|
| Funding | Placed orders are escrowed at once: buy reserves `qty·P + ceil(1 %·qty·P)` coins, sell reserves the goods. Every check runs before any change; a rejected order changes nothing |
| Matching | Price-time priority (best price, then lower sequence). Trades happen at the resting (maker) price |
| Price improvement | Released right after each fill: a buy keeps only what its unfilled rest can still cost |
| Partial / cancel / expiry | Partial fills rest. `orderCancel` and expiry (`ttl` 60 s–24 h, default 2 h of sim time; run from `tickMarket`) refund only the unfilled balance |
| IOC | `ioc: true` = market order with the player's own max price / min price; the rest returns to the wallet or bag at once |
| Fees | 1 % buyer + 1 % seller, rounded up on each order's running gross (an order never pays more than ceil(1 % of its total), so the reserve always covers it). They are an explicit sink, `book.sunk` |
| Self-match | If the best opposite order belongs to the same member, the newer (incoming) order is cancelled before it executes. Fills give no XP |
| Ownership | Coins go to the wallet. Bought goods, and goods from a cancelled or expired resting sell, go to the member's box at that hub; `orderClaim` (at the hub) moves them into the bag, and what does not fit stays in the box |
| Bounds | Integer qty 1–999 and price 1–9999; 10 open orders per member; 200 resting orders per hub/item/side; txId idempotent; fills `F<seq>` immutable, last 300 kept |
| Reads | `bookDepth` (aggregated levels); `quoteMarket` (fill qty, gross, fee, VWAP, slippage, no-liquidity) walks the real depth, not top-of-book × qty |

Spec example (prices in hundredths): buying 600 against asks 4.30×480 + 4.35×1500 costs 258 600 (= 2586.00) before fees, VWAP 4.31.
The ledger (`shared/invariants.ts`) now also counts buy escrow, sell escrow, hub boxes and `sink:fees`, so
wallets + escrow + boxes + treasuries + sunk is conserved. Tests: `tests/items-e05.test.ts` (rules, the spec example, restart, expiry,
claim, a 20-seed fuzz with no book crossed between members) and the `orderPlace`/`orderCancel`/`orderClaim` commands in the I2 fuzzer.
Not in this stage: the exchange DTO and panel (E06, with Grok G08–G10), NPC funded demand (E07), and gear listings by uid.
Also fixed: `ensureMarket` rebuilding a damaged market dropped `family.uniq` (unique items in the family store) — now kept, together with the book.

## E06 — exchange DTO (contract for the panel, Grok G08–G10)

**Read.** `exchangeView(state, pid, villageId, item, quote?)` in `shared/orderbook.ts` is pure, JSON-safe and under 12 KB with a full book.
It reads the replicated world state, so an online client builds it locally from the server's book. Only the server changes prices.

| Field | Content |
|---|---|
| `v`, `at`, `rev` | DTO version, sim time, book revision of this hub/item (changes when a resting order appears, changes or leaves, or a trade happens) |
| `hub` | `{id, name, hubs[], isHub, near, dist}`: location (orders and claims need `near`) |
| `depth` | `{bids, asks}`: up to 8 aggregated levels each, best first |
| `noLiquidity` | `{buy, sell}`: no asks to buy from / no bids to sell to |
| `last[]` | Last 20 trades `{id, t, price, qty, side (aggressor), mine}` |
| `stats` | `{window 3600 s, volume, turnover, vwap, candles[{t,o,h,l,c,vol}] per 600 s, lastPrice, lastAt, stale (no trade for 1800 s)}` |
| `me` | `{coins, have, escrowCoins, escrowGoods, box{item:n} at this hub, openOrders, maxOpen, orders[{id, side, price, qty, q0, filled, esc, exp}]}` |
| `quote` | When asked `{side, qty, limit?}`: `{filled, gross, fee, net, vwap, best, slippage, noLiquidity, rev, exp (now + 30 s)}`, walked over the real depth |
| `limits` | `{maxQty, maxPrice, feeBp, ttl{min,max,def}}` |

**Write.** These are the `BookCommand`s:
- `orderPlace {villageId, side, item, qty, price, ioc?, ttl?, txId, rev?, quoteExp?}`;
- `orderCancel {id, txId}`;
- `orderClaim {villageId, txId}`.

`orderFromQuote(view, limit, txId)` builds the IOC order bound to the quote. If the book moved (`rev`) or the quote expired, the order is refused as `stale`: nothing changes, and the toast `toast.order_stale` asks the player to look at the new price.

Tests are in `tests/items-e06.test.ts`:
- two members see one book, each with their own view of themselves;
- a JSON copy of the state gives the identical view;
- quote → exact net charged;
- a moved book or an old quote is refused with no change;
- a 999-unit order sweeping 10 levels is charged exactly the quote;
- OHLC, volume and stale/no-liquidity flags;
- far from the hub the view says so and orders are refused.

## E07 — NPC funded demand on the exchange

Each hub village trades wood and stone on the book as account `npc:<villageId>` (ingot stays players-only), so a solo family always has a counterparty. Nothing is minted: a village bid escrows coins from its own treasury, a village ask escrows goods from its own stock, and fills land back in the treasury / stock (`ledgerDiff` stays empty).

- **Lazy start**: villages stay off the book until a player places the first order (`book.live`); worlds that never use the exchange are unchanged. `book.npcOff` is a switch for players-only books (used by the E05/E06 tests).
- **Plan** (`npcPlan`, refreshed every `NPC_PERIOD` = 60 s): reference = current mid price; bid = ref·(1−SPREAD/2), ask ≥ bid+1 = ref·(1+SPREAD/2). Target stock = max(reserve, 60 % of cap); the reserve (15 % of cap, more if a building project needs it) is never sold.
- **One side only**: below target the village only buys (up to 40 per order, up to 25 % of its treasury), above target it only sells its surplus. It never bids and asks the same item at once, so there is no instant buy-low/sell-high cycle; buying stops at the target or the budget (no endless buyback).
- **Queue priority**: an unchanged plan keeps its order (same price, size within ¾ of the wish, not near expiry); otherwise it is cancelled and replaced. Orders expire after 300 s if the world stops ticking.
- **Metrics**: `npcMetrics(state)` → per village and item: stock, target, reserve, bid/ask, open qty, last price, `stockout`.

## I3 — durable stacks stay small (Grok G29 finding)

A plain stack of a durable item (tools, gear, saddle) used to become one unique row per unit on the next item tick: 9999 axes → 9999 rows (G29 saw 110016 rows and a 2.4 M px bag). Now at most `INSTANCE_CAP` (24) instances per item id per bag; the rest stays one plain stack (Standard, full condition) and is turned into instances as rows are used up. The once-a-second check (`needsExplode`) is a cheap scan that does nothing once the cap is reached. Also fixed: a plain row that knew its condition with qty > 1 kept only one unit (now one instance keeps the wear, the rest stay full). Nothing is deleted or downgraded (`tests/items-i3.test.ts`, `tests/e2e/items-i3.spec.ts`: 39998 rows on the old code, 102 now).

## E02 (rest) — durable txId dedup

The global ring (`market.seen`, last `SEEN_CAP` = 256 ids of all members together) forgot old ids, so a client message replayed later (reconnect queue, stuck socket) was applied again. Now a client id (`<pid>.<ms base36>.<n>.<rand>`, `e1-ui tx()`) is also kept in its member's own window `market.seenBy[pid].ids` (last `SEEN_PER` = 64); an id leaving the window raises `seenBy[pid].low` to its client time, and any later id of that member with a time ≤ `low` counts as a repeat (`'dup'`, nothing changes). Saved with the world; per member it costs ≤ 64 ids + one number. Only an id that names its real sender (`activeId`) touches that member's entry, so a forged id cannot block someone else. Other id formats (tests, old clients) keep the ring-only behaviour. Trade-off: a client whose clock jumps back further than its last 64 moves sees those moves refused until its clock passes the watermark again (`tests/items-e02.test.ts`).

## E04 — one coin catalog; barter priced like the counter

**Catalog** (`economy.ts itemPrice(id)`, coins): the seven village trade keys use the counter base (`villages/catalog.ts basePrices`, legacy seven-key adapter kept); every other item is its `data/economy.json baseValue` × `COIN_PER_VALUE` (4, anchored so wood is 4 in both tables); an item with neither is priced at the cost of its cheapest recipe's inputs per unit. Every item id and recipe output has a finite price (test).

**Barter (dialog trade)** now values goods with the counter's own quotes (`offerValue`: same mid price per stock level, regional factor, 12 % spread, unit-by-unit walk). What the village takes counts at its bid, what it gives at its ask; a good relation is a bonus capped like the counter's skill bonus (below the spread). A barter is accepted only if the village gives at most what it gets (`BARTER_FAIR` = 1, was +25 %). Measured before → after (best loop per village, real stock limits): counter-buy → barter → counter-sell **+82 … +148 coins** per round → **−11 … −33**; A → B → A barter cycle at relation 100 gained ~50 % → loses.

Also closed: an empty *give* side passed the check (goods for nothing and +2 relation per confirm); an empty offer raised the relation; fractional quantities; a unique (uid) item could be "given" and kept (only plain rows trade now; grade/uid never touched). Recipes: all have inputs and a time; buying the inputs at the counter and bartering the output loses for every recipe (bandage and seed used to gain ×1.3–1.4 on a default price).

Open question for Viktor (not changed): the wandering trader pays `baseValue × 0.9` coins, i.e. value units counted as coins (wood 0.9 vs ~4 at the counter). It is minted money (issuance), so it is not a loop, but the unit is inconsistent; aligning it to the catalog would pay ~4× more.

## E08 — production job engine (first site: sawmill)

`shared/production.ts`, state in `market.prod` (saved with the world). A site is `<kind>:<villageId>`; v1 every village has a **sawmill** (`craft_plank`: 1 wood → 2 planks, 2 s per unit per worker, 2 worker slots, 1000 items of storage, wage 0.2 coin per unit).

| Step | What happens |
|---|---|
| `jobStart {site, units ≤ 500, txId}` (at the village) | inputs taken from the bag into the job (`res`), the whole wage escrowed (`esc` = ceil(0.2 · units)); ≤ 3 open jobs per member per site |
| world tick (`tickJobs`, from `tickMarket`) | the first 2 jobs of a site work (FIFO); each finished unit consumes its inputs, puts its output in the owner's box at the site and pays its wage to the village treasury — exactly once; pure arithmetic on sim time (a long gap costs the same as a short one, ≤ 1 h per tick) |
| storage full | the job waits (`blocked`, one toast); nothing is deleted; it resumes when someone claims |
| `jobCancel {id}` | remaining inputs and unpaid wage come back; finished output stays in the box |
| `jobClaim {site}` (at the village) | the box goes to the bag (bag-full safe, like the exchange box) |

100 wood → 200 planks in 200 s with one worker. The ledger counts job inputs, held wages and site boxes; the I2 fuzzer sends job commands. `jobView(state, pid, site)` is the read model for the site panel (Grok G12/G13): site, slots, storage, queue with state and ETA, own box. Not in v1: fuel, tool wear, worker hiring (E09), NPC-owned jobs, graded outputs (planks are plain, so no quality roll).

## E09 — village workers on production sites

A site's worker slots are filled by real village NPCs (`production.ts crews()`), recomputed every tick in a stable order (NPC id), so it is deterministic and save/load-safe:

- **Who volunteers**: adults of the site's professions (sawmill: lumberjack, builder, porter). **Never a child or an elder** (by role or profession); never someone a player hired (`hiredT`), knocked out or hostile (`canWork`).
- **No double shift**: one person is in at most one site crew; a site takes at most `slots` people.
- **Skill**: work speed by profession (a lumberjack saws ×1.25); progress is counted in work-seconds.
- **Nobody free** → the job waits (`idle`); inputs and wage stay reserved, nothing is lost.
- **Wages** still go to the village treasury (the workers' households); `market.prod.earn` tallies them per worker for the panel / stats (not money).
- **Offline family**: jobs run on while the owner is away (the room only pauses when it is empty), the box waits, claim after coming back. Catch-up is at most `MAX_CATCHUP` (1 h) of work per tick, on the persisted site clock.
- `jobView(...).crew` lists the current crew (id, profession, speed).
- Not in E09: housing / commute (WORLD WE05), NPCs walking to the sawmill (living-village sim), shifts by time of day.

## E10 — player work orders (contracts)

`shared/contracts.ts`, state in `market.wo` (saved with the world). A work order is "bring N `item` (grade ≥ G) to `village`, P coins each".

| Command | Rules |
|---|---|
| `woPost {villageId, item, qty ≤ 999, pay ≤ 9999, g?, to?, ttl?}` | at the village; the **whole pay (qty × pay) is escrowed** (no credit, no leverage); `g > 0` only for durable/graded items; `to` names the only member who may deliver (a chore for a child); TTL 10 min … 7 days (default 1 day); ≤ 5 open per member |
| `woDeliver {id, qty \| uids}` | at the order's village, never by the poster; plain goods from plain bag rows; durable/graded goods as exact unique items (grade ≥ G, not broken) that **keep their uid**; partial delivery ok; each unit paid from the escrow at once; goods go to the poster's box at that village |
| `woCancel {id}` | poster only: the unspent escrow comes back; delivered goods stay the poster's |
| expiry (world tick) | same as cancel, also while the poster is offline (coins to their slice) |
| `woClaim {villageId}` | the box (plain + unique rows) to the bag, bag-full safe |

A delivery gives **no XP and no skill**: those come only from the real gathering / crafting that made the goods. The ledger counts escrow and boxes (unique rows by uid); the I2 fuzzer sends work-order commands. `woView(state, pid, village)` is the board read model (Grok G14): open orders, `mine` / `forMe` / `open` flags, how many I could deliver now, my box.

## E12 — economic soak (1000 sim hours × 5 seeds × 7 scenarios)

`scripts/soak-economy-core.ts` runs the economy only — village simulation (`tickVillages`), counter market, exchange with
village orders, sawmill jobs, work orders (`tickMarket`) — on a 2 s clock, about 2.5 min per 1000 sim hours. Scripted
players act **only through real commands** (`RoomSim.command`: `villageTrade`, `sellToTrader`, `orderPlace`, `jobStart`,
`woPost`, …). Movement, combat, quests and rendering are not simulated. Player gathering is a **model**: 240 wood + 120
stone per player per hour put in the bag. Income numbers scale with that guess, so read them as relative (where coins
come from), not as a promise of absolute pay.

```
node scripts/soak-economy.mjs                         # the full run below (~1.3 h); raw reports: docs/economy/e12-soak-1000h.json
node scripts/soak-economy.mjs --hours 48 --seeds 1,2 --scenarios solo,mature --json out.json
```

The runner exits 1 if any run breaks an invariant or finds a zero-input coin loop. `tests/items-e12.test.ts` is the CI gate: every scenario, 12 hours, invariants 0, loops 0, and coins created only at the trader.

| Scenario | Players |
|---|---|
| none | nobody acts; the world runs on its own |
| solo | 1 adult gathers, sells at the counter, sends the overflow to a trader, buys food |
| coop | 3 players (one of them a child) do the same at different villages |
| oversupply | 3 players dump 4× wood into one village |
| whale | 1 player with 1 000 000 coins buys 50 of every key each hour; 1 gatherer |
| stress | solo, with every village treasury at 0 |
| mature | 3 players on the exchange (sell wood, IOC stone buys), sawmill jobs, work orders for planks among themselves |

Every run checks `checkInvariants` every hour: conservation, no negative or non-finite values, escrow matches. It also measures:

- **CPI**: the basket of 7 keys × all villages at mid price, as end ÷ start.
- **Village treasuries.**
- **Stockout**: the share of village-hours a key cannot be bought.
- **Trade fill**: commands that changed coins or bag ÷ commands sent.
- **Novice income**: the first player's coins per hour.
- **Top coin share**: one account's share of all coins (players + villages).
- **Coin sources**: the trader vs the counter, plus the ledger's net change.
- **Zero-input loop probe**: is buying 10 at any counter (best relation) cheaper than a trader pays for them (wish bonus included)?

### Results

| scenario | seeds | CPI end (min) | treasury start→end (min) | novice coins/h | coins in /h: trader · counter | trade fill | top coin share | stockout (village-hours) | invariants · loops |
|---|---|---|---|---|---|---|---|---|---|
| none | 5 | 0.62–0.66 (0.61–0.65) | 57→53–60 (53–60) | 0 | 0 · 0.00 | 0% | 41–60% | food 100%, goods 0–74% | 0 · 0 |
| solo | 5 | 0.64–0.65 (0.64–0.65) | 57→36–69 (36–57) | 349 | 349 · 0.04–0.09 | 18% | 100% | food 100%, goods 0–25% | 0 · 0 |
| coop | 5 | 0.61–0.66 (0.61–0.65) | 57→12–100 (12–60) | 349 | 1039 · 0.12–0.19 | 18% | 34% | food 100%, goods 0–74% | 0 · 0 |
| oversupply | 5 | 0.62–0.66 (0.61–0.65) | 57→37–44 (37–44) | 868 | 2596 · 0.02 | 5% | 33% | food 100%, goods 0–74% | 0 · 0 |
| whale | 5 | 0.66–0.71 (0.62–0.66) | 57→158257–220038 (53–60) | -220–-158 | 0 · 0.00–0.01 | 0% | 78–84% | stone 0%, fiber 0%, food 100%, hide 0%, goods 0–74% | 0 · 0 |
| stress | 5 | 0.62–0.66 (0.61–0.65) | 0→12–24 (0) | 349 | 349 · 0.04–0.06 | 18% | 100% | food 100%, goods 0–74% | 0 · 0 |
| mature | 5 | 0.63–0.66 (0.62–0.65) | 57→23836–24087 (47–53) | 245 | 931 · 0.00–0.01 | 28% | 39% | food 100%, goods 0–49% | 0 · 0 |

1000 sim hours per run, 35 runs, seeds 7, 20260412, 99991, 1, 4242. **Invariant violations: 0. Zero-input coin loops: 0.** In every run the ledger's net coin change equals exactly what traders paid, so every other path moves coins without creating them.

- Mature: village treasuries grow to ~24 000. That is the players' own coins flowing to villages as sawmill wages and exchange buys, not new money.
- Whale: treasuries grow to ~160–220 k, which is the whale's money.
- Trade fill is low (5–28 %) because village stocks sit at cap ("the market is full") and treasuries are empty. Overflow goes to the trader.
- **Sawmill** (mature, extra run of 5 seeds × 100 h, sampled every 60 s):
  - Utilization is 1.7 % running, 0 % blocked, 0 % waiting for a crew. The players order about 120 units per hour, while a full crew saws about 3600 units per hour, so use is limited by demand, not capacity.
  - Margin at trader prices: 40 wood (worth 36 coins) + 8 wage → 80 planks (worth 39 coins), so about −5. The sawmill saves time for building; it is not a money maker. That fits the "no zero-input positive loops" rule.

### Found and fixed (the soak's evidence)

1. **Selling to a trader one unit at a time paid twice the value.** The trader paid `max(1, round(value))` per sale: 10 planks sold singly = 10 coins, in one batch = 5. One wood makes 2 planks in 2 s at no station, so this doubled the faucet (2 coins vs 0.9 per wood). Now `traderPay()` (shared/economy.ts) floors the **batch** value: floor(a) + floor(b) ≤ floor(a + b), so splitting never pays more. A sale worth < 1 coin is refused and **the goods stay in the bag** (`toast.trader_small`, RU/EN). The hook in create-game is 2 lines.
2. **Counter → trader loop.** A village flooded with wood (stock at cap) sold 10 wood for 8 coins with the best relation. A trader paid 9 for them, or 13 on its wood-wish day. That loop needs no gathering at all, only village production. Now `buyQuote` never goes below `traderPay(item, n, n) + 1`, the trader's wish-day price, applied after relation discounts. Selling to a village is unchanged. With the fix the probe finds 0 loops in every run.

### Findings for decisions (not tuned: no owner decision yet)

- **[Resolved by E12b below: online trader price]** **The wandering trader is the only coin faucet that matters** (quests aside, not simulated). It pays `baseValue × 0.9` for any amount, forever. In the runs it supplied ≥ 99.9 % of all new coins. Village counters pay almost nothing over 1000 h: village treasuries start at ~60 coins **in total** and earn coins only when players buy. Gathering income is therefore linear and uncapped: whatever you bring the trader, you get. Options for Viktor:
  - (a) keep it (simple, kind to kids);
  - (b) a daily trader budget per trader (e.g. 300 coins/day) that refills, with the rest going to the villages;
  - (c) diminishing pay for the same item on the same day.
- **Village treasuries never grow on their own**, so the village counter cannot buy from players in practice ("the village has no coins" most of the time). A small coin income for villages from their own production would make the counter a real outlet. That would be a new faucet, so it needs a number.
- **Deflation is built into the village simulation, not caused by players.** CPI ends at about 0.61–0.66 even with nobody playing, because wood/stone stocks rise to cap and prices fall. Then it stays flat for the rest of the 1000 h: no runaway inflation or deflation in any scenario.
- **Food is almost never for sale at a counter** (100 % of village-hours in every scenario, also with no players). Villages keep a reserve of 3 food per resident and eat the rest, so families get food from hunting, fishing and farming, not from the market. That is the village simulation's balance; I am reporting it to its owner, not tuning it.
- **75 % Legendary at full mastery** has no coin effect to soak. Quality never prices into coin creation: the counter trades raw keys, the trader and the exchange take plain rows only, and graded goods move only player-to-player through work orders, which conserve coins. Its economic effect is on durability and repair (E1/B1), which this soak does not model.

## E12b — wandering traders as an online market (owner decision)

Viktor's answer to the E12 finding "the trader faucet has no cap": **no daily budget and no daily price**. The market works online: every unit sold lowers the price at once, and the price recovers gradually.

- Price of the next unit = `baseValue × 0.9 / (1 + s / 60)` (`data/economy.json → trader`):
  - `s` is how many units of that item were sold to traders recently, **world-wide**: all traders are one market, so walking to the next trader does not reset it;
  - at `s = 60` the price is half.
- `s` fades continuously with play time (`simTime`): `s × exp(−Δt / 600 s)`. That is about 7 minutes to recover half, and nearly full in 30 min. There are no daily steps (a game day is only 120 s).
- A batch is priced unit by unit down the curve, then the total is rounded down. Selling in parts at the same moment therefore never pays more, and a sale worth < 1 coin is still refused with the goods kept (E12).
- The daily-wish bonus (×1.5 on up to 10 units per trader per day) still applies on top.
- The state lives in `market.trader` (saved with the world, kept on a market rebuild). `traderPriceMul(state, item)` gives the current factor for a UI meter.
- The counter's floor (E12 loop fix) uses the **best** trader price (fresh market, wish day), so the counter → trader loop stays closed.

Effect in the soak (100 h × 5 seeds; 0 invariant violations, 0 loops; net coins still equal trader pay):

| scenario | before (no cap) | E12b |
|---|---|---|
| solo, novice coins/h | 349 | 161 |
| coop, all coins/h | 1039 | 264 |
| oversupply (4× wood dump), all coins/h | 2596 | 207 |
| mature, all coins/h | 931 | 255 |

A natural ceiling emerges per item without any budget. Even selling non-stop, the traders pay at most `rate × base × 60 / 600 s` per item, which for wood is about 324 coins per hour of play. Small sales hardly notice: 10 sticks fetch about 93 % of the fresh price.

## E11 — freight between villages (courier contracts)

`shared/freight.ts`, state in `market.fr` (saved with the world). **No teleport**: goods travel only in a real player's bag, with real weight, and someone has to walk them there.

| Command | Rules |
|---|---|
| `frPost {from, dest, item, qty ≤ 999, pay, col?, to?, dur?, ttl?}` | at `from`; plain goods from the bag (taken across all plain rows); **pay and goods escrowed at once**; `col` = the collateral asked of the hauler (0 is fine in a family); `to` = the only member who may take it (a chore for a child); `dur` = time to deliver once taken (5 min … 24 h of play time, default 1 h); `ttl` = how long the offer stays up (10 min … 7 days); ≤ 5 per member |
| `frAccept {id}` | at `from`, never by the poster; the collateral is escrowed; **the goods go into the hauler's bag** (bag-full safe); the delivery clock starts |
| `frDeliver {id}` | by the hauler, at `dest`, with the goods in the bag; the goods go to the poster's box at `dest` (the E10 board box, claimed with `woClaim`); the hauler gets the pay **and** the collateral back |
| `frCancel {id}` | poster only, only while nobody took it: pay back, goods to the poster's box at `from` |
| expiry (world tick, also offline) | an offer nobody took closes like a cancel; **a late carry** closes in the poster's favour (pay back + the collateral); the hauler keeps the goods (nothing is ever deleted) |

- `frQuote(state, from, dest, item, qty)` → road metres (straight × 1.25), suggested pay (0.05 coin per kg per 100 m) and suggested collateral (the goods' counter value). It is a hint for the post dialog: the poster sets the pay.
- `frView(state, pid, village)` is the board read model: offers leaving this village (with `canTake`), what I carry (time left, `canDeliver` here), what I posted.
- Ledger: escrow `fr:<id>` (pay + collateral) and the goods held until pickup. The I2 fuzzer sends `frPost / frAccept / frDeliver / frCancel`, including replays.
- Not yet: durable / graded goods (they keep their uid; use work orders or the family store); NPC haulers; cart cargo; a route length from the WORLD path API (the quote uses straight × 1.25 so it works for v1 and v2 worlds alike).

**Bug found by the fuzzer and fixed (also in E10):** `takeItem` / `itemQty` only see the **first** plain row of an item. A bag can hold two plain rows of one item (for example after moving items between slots). Code that checked the total across rows and then called `takeItem` took nothing while still crediting the escrow or box, and the goods were duplicated. That affected E10 `woDeliver` and my first freight draft. New `takePlain()` / `plainTotal()` in `shared/inventory.ts` take across all plain rows, all or nothing. There is a regression test in `tests/items-e11.test.ts`.

## I5 — quality rollout (data-driven)

Quality is authored per item in `data/items.json`:

```json
"hide_vest": { "id": "hide_vest", "quality": { "enabled": true, "maxGrade": 4, "durability": 100 }, … }
```

- `enabled`: crafting rolls a grade (Standard … Legendary) with the mastery odds (QUALITY-1). Otherwise the item is made Standard.
- `maxGrade`: the highest grade this item may roll. It can only **lower** the recipe tier cap (`min(4, tier + 1)`).
- `durability`: base max durability at Standard, tier 1 (it was hard-coded: 100, saddle 150).
- `QUALITY_GEAR`, `baseDurability` and the craft cap are now derived from this data (`shared/quality.ts qualitySpec`).

Rollout:
- **First slice** (unchanged): axe, pick, trail_boots, ranger_bag.
- **I5** adds: hammer, cloth_hat, hide_vest, hide_pants, leather_gloves, saddle.
- Every one of them was already a durable item, so the durable set, old saves and repair are unchanged. Old plain rows become Standard with full durability (the existing migration), and nothing is lost in Family.

Not rolled out, with the reason:
- **sickle**: durable, but it has **no recipe** (the validator found this). It is authored `enabled: false` until a recipe exists.
- **sling, lasso**: not durable today. Giving them wear needs a use hook in the COMBAT / capture code, so it is a COMBAT handshake.
- **workbenches**: buildings with their own station durability (`sdur`), not inventory items. Graded buildings need a build-quality design first.
- **bows / crossbows / melee weapons**: not ITEMS catalog items (COMBAT data). There are **no firearms**: the validator refuses quality for any id that looks like a gun, rifle, dart or powder weapon.
- **Authored sidegrades** (speed vs durability vs stamina for the first 4 items): new item ids need icons, art and RU/EN names, so they are a separate stage (I5b). There will be no random affixes.

`tests/items-i5.test.ts` checks:
- the whole catalog: sane specs; enabled ⇒ single-stack, durable, craftable, never a firearm;
- the durable set did not grow; the old base durability and tier caps are pinned;
- for **every enabled recipe**, the odds sum to 100, are never negative, have nothing above the cap, and are monotone in mastery, with exactly 75 % Legendary at full mastery where the cap is 4;
- a crafted vest is unique, graded and has grade-scaled durability;
- old plain rows migrate to Standard with full durability.

## I7a — traders buy graded / durable items

Before I7a only plain rows could be sold (`sellToTrader` sees plain rows only), so a spare or low-grade axe, vest or saddle had
no use at all. Now `sellUid {uid, txId}` (shared/resale.ts, routed by itemsCommand) sells one unique bag row to a trader within
8 m: pay = cost value × trader rate (0.9) × grade value × condition, at the online trader price of that item id (every sale
lowers the next price, it recovers over 600 s — the same saturation as plain goods). Data: `data/economy.json` `resale`.

- grade value `[1, 1.25, 1.6, 2.1, 3]` (I7a; **lowered in I7b to `[1, 1.2, 1.45, 1.75, 2.2]`**, see below); condition = 0.4 + 0.6 × dur/max (broken still sells unless its inputs are worth < 1 coin).
- Standard at full condition = what the inputs pay sold raw: crafting alone mints nothing; a better grade is paid for.
- Counter floor: `buyQuote` never sells a counter item (the hammer) for less than a trader pays back for it as a Standard
  instance (tested at the lowest flooded-stock price and the maximum bonus) → no counter → trader loop.
- Worn / held gear must be taken off first; trade packs are not sold here; selling is always the player's choice (confirm overlay).

| Item | cost value | Standard | Fine | Superior | Masterwork | Legendary | Standard broken |
|---|---|---|---|---|---|---|---|
| axe | 8.60 | 7 | 9 | 12 | 16 | 23 | 3 |
| cloth_hat | 3.00 | 2 | 3 | 4 | 5 | 8 | 1 |
| hammer | 3.60 | 3 | 4 | 5 | 6 | 9 | 1 |
| hide_pants | 5.00 | 4 | 5 | 7 | 9 | 13 | 1 |
| hide_vest | 6.75 | 6 | 7 | 9 | 12 | 18 | 2 |
| leather_gloves | 1.85 | 1 | 2 | 2 | 3 | 4 | 0 (refused, kept) |
| pick | 10.00 | 9 | 11 | 14 | 18 | 27 | 3 |
| ranger_bag | 11.50 | 10 | 12 | 16 | 21 | 31 | 4 |
| saddle | 13.15 | 11 | 14 | 18 | 24 | 35 | 4 |
| trail_boots | 4.90 | 4 | 5 | 7 | 9 | 13 | 1 |

(fresh trader price, coins, I7a values — superseded by the I7b table). For scale: E12b solo income ≈ 161 coins/h.

## E11b — freight: road metres, delivery time, the cart

- `frQuote` in world v2 uses real road metres over the trail graph (WORLD `routeLength`, #109); world v1 keeps straight × 1.25.
  Lakeside → Meadow: 990 m road (straight × 1.25 said 846). It also returns `dur`, a suggested delivery time:
  600 s + metres / 1.5 m/s, whole minutes, clamped to 5 min … 24 h, and `road` (true when the trail graph was used).
- `frAccept { cart: true }` loads the goods straight onto the family cart when it stands within 6 m and has room for the whole
  load (else refused with cart_far / cart_full; the bag path is unchanged). `frDeliver` takes the load from the bag first,
  then from the cart next to the hauler.
- Ledger gap closed: goods on the cart were not part of the invariant ledger, so `cartLoad` looked like goods vanishing.
  The cart's cargo is walked now; the fuzzer drives cartLoad / cartUnload and frAccept with the cart.
- Fuzzer fix: the replay pool line in tests/items-fuzz.test.ts had its `pool.push(...)` call swallowed by a comment since I2,
  so txId replays never ran. Fixed: 44 replays on seeds 1–5, all conserve and change nothing.

## I7b — economy soak with graded resale (and the tuning it led to)

`node scripts/soak-economy.mjs --hours 200 --seeds 7,99991,4242 --scenarios solo,mixed,crafter,master` (raw:
`docs/economy/i7b-soak-200h.json`). New scenarios, one player each:
- **mixed** (control): an hour of gathering as a MODEL (wood G, stone G/2, scrap G/6, hide G/8, fiber G/4), sold raw;
- **crafter**: the same mix, crafted into quality gear at the village workbench (axe, pick, boots, vest, hat, bag, saddle, up
  to 6 each per hour), all sold with `sellUid`, leftovers sold raw — grades as the real odds give them (no mastery training);
- **master**: as crafter, but every piece forced to Legendary — an upper bound above real full mastery (75 % Legendary).
Crafting time is not modelled (instant), so crafter / master are upper bounds on throughput too.

| Scenario | coins/h (3 seeds) | vs mixed | graded sold (200 h) | violations |
|---|---|---|---|---|
| solo (E12b baseline, wood + stone only) | 161 | — | — | 0 |
| mixed (control) | 276 | 1.00 | — | 0 |
| crafter | 312–313 | 1.13 | 4801 (73 % Standard, 15 % Fine, 12 % Superior) | 0 |
| master (all Legendary) | 402 | 1.46 | 4801 | 0 |

With the I7a values (Legendary × 3) master made 492/h (1.78 × the same raw mix) in a 24 h probe. **Tuned**: grade value
`[1, 1.2, 1.45, 1.75, 2.2]` — a crafter at the very top earns about 1.5 × a gatherer of the same materials, a beginner about
1.1 ×; the novice gatherer is untouched (161/h). Part of the crafter's gain is not the grade at all: selling seven different
items spreads the per-item trader saturation (selling one raw good floods its price faster). No zero-input loop (selling needs
materials; the counter floor covers the resale price); CPI and treasuries as in E12.

Prices now (fresh trader, coins):

| Item | cost value | Standard | Fine | Superior | Masterwork | Legendary | Standard broken |
|---|---|---|---|---|---|---|---|
| axe | 8.60 | 7 | 9 | 11 | 13 | 17 | 3 |
| cloth_hat | 3.00 | 2 | 3 | 3 | 4 | 5 | 1 |
| hammer | 3.60 | 3 | 3 | 4 | 5 | 7 | 1 |
| hide_pants | 5.00 | 4 | 5 | 6 | 7 | 9 | 1 |
| hide_vest | 6.75 | 6 | 7 | 8 | 10 | 13 | 2 |
| leather_gloves | 1.85 | 1 | 1 | 2 | 2 | 3 | 0 (refused, kept) |
| pick | 10.00 | 9 | 10 | 13 | 15 | 19 | 3 |
| ranger_bag | 11.50 | 10 | 12 | 15 | 18 | 22 | 4 |
| saddle | 13.15 | 11 | 14 | 17 | 20 | 26 | 4 |
| trail_boots | 4.90 | 4 | 5 | 6 | 7 | 9 | 1 |

## I5b — authored sidegrades (refit at a workbench)

Queue I5: "authored sidegrades (speed vs durability vs stamina) for the first 4 items only; no random affixes". Implemented as a
variant on the same row (`sg`), not new item ids (no new art, no new loot): `data/items.json` → `sidegrades` on axe, pick,
trail_boots, ranger_bag; code in `shared/sidegrade.ts`, factors read by `shared/quality.ts` `sgSpec`.

| Variant | effect (tool speed / walk speed / bag carry) | durability (max) | stamina (gather / sprint) | items |
|---|---|---|---|---|
| swift ("Roomy" for the bag) | ×1.12 | ×0.75 | — | all four |
| sturdy | ×0.92 | ×1.40 | — | all four |
| steady | ×0.96 | — | ×0.70 | axe, pick, boots (a bag uses no stamina) |

Economy: every variant is one gain for at least one cost (tested), so no variant is an upgrade. A refit costs 3 scrap + 2 of
the repair material (wood for tools, hide for leather gear; `economy.json` → `refit`) — a sink only. The trader pays the same for
every variant (resale ignores `sg`), so refits mint no coins. Condition keeps its share of the new max, rounded **down**: a
refit never repairs, and refit ping-pong can only lose a point (tested over 30 refits). A broken item stays broken.
Saves: `sg` rides on the row / `equipQ[slot]`; an unknown value from a foreign save loads as the plain item (items-save-guard).

## I8 — professions learned by doing

`shared/professions.ts`. Five professions per family member, on top of the K7 skill points: smith (crafting `tools`),
tailor (crafting `clothes`), woodcutter (trees), miner (stone, scrap), forager (fiber). One experience point per crafted item /
gathered unit of the member's own work; nothing is earned by itself, by hired helpers or offline (no child labour, no
micromanagement). Ranks 0..5 at 10 / 35 / 90 / 180 / 300 xp, capped (finite). Stored in `state.skills[member].xp`.

| Profession | Effect per rank | Where |
|---|---|---|
| smith / tailor | the craft-odds profession input (weight .45) = max(K7 builder / tracker rank, profession rank) | repair.ts craftMastery |
| woodcutter / miner / forager | +5 % gather speed for that resource only (rank 5 = +25 %) | create-game gather loop hook |

Economy: no new coins or items — faster gathering of one resource and better odds for one craft family, both bounded at rank 5
and equal to what K7 points already give, so the I7b soak bounds hold. Respec (`resetSkills`) refunds the K7 points as before
and keeps profession experience (earned, never lost).

## I9 — crop and food quality

`shared/crops.ts`. A farm harvest still gives its fiber exactly as before (`plants.json` → `farm`), so every recipe and the
trade pack are untouched. On top of it come 2 vegetables (🥕, new food item, weight 0.5) on a graded stack, `g` 0..2 =
Standard / Good / Excellent. Graded stacks merge only with the same grade.

Grade odds come from the harvester's score `s = 0.12 × own K7 farmer rank + 0.3 if fertilized + season`. The season term is
+0.1 in the Florida wet season and −0.1 in the dry one; the dry malus is 0 in Family, and other maps have no seasons. The
odds are `Excellent = 0.6 s²` and `Good = min(1 − Excellent, 0.2 + 0.5 s)`, and Standard is the rest. They sum to 1 and are
monotone in s (tested); a novice on bare soil can never roll Excellent. Fertilizer is 1 charcoal (wood ash) on a growing,
unfertilized plot in reach. It lasts until that plot's next harvest, so it is a sink. The roll is deterministic: `jobRoll`
over the world seed, the plot id and its harvest count.

Eating: hunger 30 × [1, 1.25, 1.5]; Excellent also heals 10 hp. No new vitals. Spoilage did not exist and was not added.
Vegetables have no trader price, so they mint no coins. Saves: graded rows and the plot `fert` / `hv` fields round-trip;
older plots without them work as before.

## E08b — quote before a production job (OWNER-NEXT E08/E09 review)

Review of E08/E09 against OWNER-NEXT. Already in place: funded jobs (inputs reserved and the wage escrowed at start),
`slots`-limited FIFO, output capacity that blocks without deleting, cancel refunds, save/load and catch-up (`MAX_CATCHUP`)
determinism, adults-only volunteer crews (no child or elder, no double shift), finite speed by profession. Gaps closed:

- `jobQuote(state, site, units)` (`shared/production.ts`) is pure. It returns `inputs`, `have`, `wage`, `out {item, n}`,
  `crew`, `queued`, a rough `eta` and `ok` / `reason` (`bad | far | need | limit`). 100 wood gives 200 planks for 20 coins.
- `jobStart` takes exactly what the quote says. A client that sends the quote back (`quote: { wage, n }`) is refused with
  `toast.job_stale` if the numbers changed meanwhile. Nothing moves and the txId is not spent. Old clients without a quote
  still work.
- Inputs count every plain bag row (`plainTotal` / `takePlain`), so split wood stacks no longer refuse a job. Graded or
  durable rows are never used as inputs.
- Tests (`tests/items-e08b.test.ts`) check:
  - quote = take;
  - a refused or stale start leaves the ledger unchanged;
  - 1 s ticks, 7 s ticks and one 3600 s catch-up end in the same state;
  - no plank appears in a box without its wood leaving a job, and coins only move from the owner to the village.

## I11 — encounter loot grade (COMBAT K10) and rematch materials

`shared/loot.ts`, pure and deterministic; COMBAT calls it, and ITEMS owns the numbers.

- `lootGrade(seed, encounterId, index, tier, regionTier, curated = false)`:
  - the odds are `craftDistribution(s)` with `s = 0.4·tier/4 + 0.2·regionTier/4`, so the maximum is 0.6;
  - the ceiling is Masterwork (3). Legendary is possible only for `curated` one-time rewards, at about 20 % at the top, while a master crafter gets 75 %;
  - the roll is `jobRoll(seed, 'loot:'+id, index)`. The caller passes a saved counter, such as the rematch number, so reloading never rerolls.
- `rematchMaterials(...)`:
  - gives one plain material from the tier pool (hide / fiber / wood … ingot / leather / cloth);
  - the amount is (4 + 2·tier) coin-equivalents × the grade bonus (1–1.5), so at most about 19 coin-equivalents;
  - it gives no coins and no gear. How often a rematch pays stays the arena rematch time.

## E15 — earthworks bill, escrow and commit (WE10c, not wired yet)

`shared/earthworks-bill.ts` is pure and uses WORLD's delta engine. Nothing in the game calls it until a hook passes the game's live terrain (`EarthCtx`).

**Bill** (`EW` constants):

| What | Cost |
|---|---|
| Moving earth (cut + fill) | labor ⌈0.25 × m³⌉, at least 1 |
| Fill beyond the cut | 1 stone per 2 m³ |
| Each metre of edge more than 0.5 m from the ground around it (a retaining wall) | 2 stone + 1 plank |
| Tool | a pick in the bag (not used up) |

- Spare cut soil is spread, so digging never makes an item.
- No coins move.

**Limits:**
- world v2 only;
- an adult member only (by the member profile, not the phone's parental default);
- size up to 24 × 16 m, grade 12 % or less, crossfall 5 % or less, edge step 3 m or less;
- `DELTA_MAX_TILES`;
- WORLD protection, plus every member online or offline, builds, farms and resource nodes.

**Quote:** returns `ok`/`reason`, the bill and a hash over (rev, footprint, bill).

**Commit:** one transaction.
- A different hash means `stale`; a replayed tx means `dup`. Both move nothing.
- Then it takes the items and labor, writes `state.terrainDelta` (rev + 1) and calls `ctx.apply` (WORLD re-grounding and nav reset).
- There is no undo. A reversal is a new funded project, so dig + fill back costs twice and never pays.

**Open for Viktor / Lead at wiring:** existing family worlds, or new worlds only.

## I9b — graded crop stacks can be stored and sent (found by the fuzzer extension)

The I2 fuzzer now also covers four new paths:
- the quoted sawmill start (E08b);
- eating and fertilizing (I9);
- graded vegetables through a crate, the family store and a parcel.

The ledger key for a graded stack without uid is now `id#g`. Before, a grade dropped or forged in a transfer was invisible to `ledgerDiff`.

**What this showed:** Good and Excellent vegetables could not be put in a crate, the family store or a parcel at all. Each command was refused without a word. Nothing was lost, but a family could not keep or share its best harvest.

**Fix:**
- New helpers `gradedTotal`, `takeGradedStack` and `addGradedStack` in `inventory.ts`.
- New `moveInGraded` / `moveOutGraded` in `container.ts`.
- `familyMove` and `parcelSend` / `parcelClaim` take an optional `g`.
- The family store has a new `family.graded` list, covered by the save guard and the invariants.
- The e1 Family tab lists graded rows with their grade (Put / Take).

## I9c — graded crop stacks in the player exchange; G143 pack binding pinned

**Exchange.**
- An offer can carry `graded: [{ id, g, qty }]`, one entry per item and grade.
- `cleanOffer` sums repeated entries and drops junk (an unknown item, an invalid grade, a quantity ≤ 0).
- `holds` checks `gradedTotal` both when an offer is made and again when both sides confirm.
- The swap moves the stacks whole with `takeGradedStack` / `addGradedStack`.
- The bag-capacity check counts a new row only when the receiver has no stack of that grade yet.
- The e1 exchange window shows each graded bag row with its own stepper and lists offered grades in "You give / They give".

**Pack binding.** G143 (Grok) changed `packBuy`/`packDeliver` in `shared/market.ts`: a pack bought for village A pays only at A. `tests/items-i9c.test.ts` now pins that:
- delivery at B is refused and moves nothing;
- delivery at A pays;
- buying for the same village, an unfunded village or a full village moves nothing;
- cancel returns the goods and the refund, keeping coins and units conserved;
- the binding survives save/load.

## G-3 — player stalls (LEAD, owner decisions 2026-12-08)

`shared/shops.ts`, UI `client/src/ui/panels/shop-ui.ts` (+ a "🏪 Stall" button in the crate window). A stall is a **crate its owner built** that was opened for business (`PlacedBuild.shop`: name, prices, till, sold, demand accumulators, last tick). The shelf is the crate's own contents (already in the ledger); the till is counted as `shop:<uid>` coins. **No rent** and no new building piece: materials of the crate are the cost. Anybody, a child included, may own up to 3 stalls.

| Command | Rules |
|---|---|
| `shopOpen {uid, name?}` / `shopClose` / `shopRename` | owner only, within 4.5 m; close brings the till home, goods stay in the crate; access defaults to Family (restock) |
| `shopPrice {uid, item, price}` | owner only; whole coins inside [0.5×, 2×] the catalog price (`priceBand`); 0 = back to the catalog price |
| `shopBuy {uid, item, qty, price, txId}` | any other member within 4.5 m; the price the buyer saw must still be the price (else `stale`, nothing moves); coins to the till, goods to the bag (bag-full safe); replay applies once |
| `shopTill {uid, txId}` | owner takes the till in person (nothing teleports) |
| `tickShops` (world tick, also offline) | the nearest village (market radius + 60 m) buys **only the seven village trade goods** from the shelf: at most one unit per item per 90 s at its ceiling, up to ×1.5 faster when cheaper; paid from the village treasury into the village stock; stops when the treasury is empty or the village is full; catch-up ≤ 1 h per tick; deterministic (no random numbers) |

**No loop by construction:** the village's ceiling is `min(catalog price, what its own counter charges now)` (`npcCeiling`), so buying at the counter and reselling to a stall cannot make coins (a test found the counter selling wood below the catalog price at full stock; the ceiling follows it). Villagers never pay above the ceiling, so a stall priced at the catalog price sells to villagers only when the village is short of that good.

Tests: `tests/lead-shops.test.ts` (9, incl. a 100 sim-hour soak: ledger exact), the I2 fuzzer sends shop commands, e2e `tests/e2e/lead-shop-stall.spec.ts` (real taps, 956×440). Not in v1: graded / unique goods on the shelf (G-3b), non-trade goods for villagers (G-4 needs board), shop tiers and upgrades with a profession-rank gate (G-5), a stall sign in the 3D world.

### G-3b — graded and unique goods on the shelf

A shelf row is one of three kinds: a **plain stack**, a **graded stack** (crops with a grade, `item@g`) or **one unique piece** (`u:<uid>`: tools, gear). The catalog value of a unit is `itemPrice × gradeValue[g] × condition share` (`resale.ts`: the same scale traders use, so a Masterwork axe lists for more than a Standard one and a worn one for less); the owner's price band is 0.5×–2× of that value, per row. `shopBuy` / `shopPrice` take `g` (graded stack) or `itemUid` (unique piece). A unique piece is sold as itself: **uid, grade, wear and maker survive** the move to the buyer's bag, its price key is dropped, a duplicate uid is refused. Villagers still buy only plain trade goods (never a unique piece). Tests: `tests/lead-shops.test.ts` (+4), the I2 fuzzer buys unique rows, e2e `lead-shop-stall` (axe with grade chip bought by a real tap).

### G-5 — shop tiers and upgrades (LEAD, taken from ITEMS: lane silent)

Owner decision 2026-12-08: the tier is the **shop's own upgrade level**, and each upgrade also needs the **owner's profession rank**; no rent, the sinks are materials and the upgrade. `shared/shops.ts` (`SHOP_TIERS`, `shopUpgrade`, `upgradeQuote`), command `{ type: 'shopUpgrade', uid, txId }`, UI: the stall window's **⬆ Upgrade** card.

| tier | shelves | villagers walking in | reach from the village edge | owner rank (best craft) | cost |
|---|---|---|---|---|---|
| 🏪 Stall | 12 | ×1 | 60 m | — | the crate |
| 🏬 Shop | 16 | ×1.5 | 90 m | 2 Journeyman | 30 plank, 10 stone, 6 rope, 60 coins |
| 🏛️ Emporium | 20 | ×2 | 120 m | 4 Master | 40 plank, 20 brick, 6 iron rod, 4 cloth, 150 coins |

- Paid up front, no debt. Materials leave the owner's bag (`takePlain`, all plain rows); the coins go to the **treasury of the village** whose people reach the stall (its carpenters build the shelves): nothing is minted or burned, the ledger sees only the materials leave. No village in reach → refused (`toast.shop_novillage`), there would be no customers anyway.
- The level is stored on the **building** (`PlacedBuild.shopLvl`), not on the open stall: closing and reopening keeps the shelves that were paid for. `container.ts slotsOf(b)` is the shelf cap everywhere (moves in, unique / graded moves, load path `migrateBuilds`), so an upgraded shelf never loses a row on load.
- Walk-ins: `tickShops` multiplies the demand accumulator by the tier's `foot`; the village is found within `radius + range` of the tier. Same ceilings as G-3 (never above the catalog / counter price), so a bigger shop sells more often, never dearer.
- Rank = `headlineTitle` (the member's best I8 profession), so a child with a Journeyman craft may upgrade her own stall too.
- Owner only, at the stall, on an open stall, txId once. Tests: `tests/lead-shop-tiers.test.ts` (8), the I2 fuzzer sends `shopUpgrade` (a sink, replay-checked), e2e `tests/e2e/lead-shop-tiers.spec.ts` (EN + RU: ✗ on the missing rope, Build off; rope added → Build on; real tap → Shop, 140 coins, village +60, crate window 1/16). Balancing numbers are proposals: tune after the owner plays.

### G-5b — the hired shopkeeper (LEAD)

`shared/shops.ts` (`shopHire`, `shopFire`, `keeperCandidate`, upkeep in `tickShops`), `shared/shop-keeper.ts` (the body: `isKeeper`, `keeperStep`), UI: the owner's **⚙ Manage** card (upgrade + shopkeeper + Close stall in one place, so the shelf view keeps only selling).

- Who: an adult of the village whose people reach the shop, by the E09 crew rules — never a child, an elder or a guard; not on a player's errand (`hiredT`), not knocked out, not hostile; a **trader** first, then porter / farmer / fisher / forager / builder / hunter / lumberjack / mason, by NPC id (deterministic). One person keeps one shop.
- Where: only a **Shop or an Emporium** (a plain stall has no counter: `toast.shop_keeper_tier`).
- What he does: **×1.5 walk-ins** (on top of the tier). His wage is **10 % of what villagers pay** (`KEEPER_CUT`), which simply stays with his village (his household): the village pays the till only the other 90 %. The till never pays out, so a child's shop can never go into debt; nothing is minted (ledger exact). Player purchases are not cut.
- In the world: he walks to 1.3 m in front of the crate (`keeperSpot`) and stands facing the street, with a short serving motion every ~9 s of sim time (no random numbers). The village sim leaves him to the host game like a hired helper (`villages/sim.ts`: no council task, no profession rebalance, never picked to emigrate); production crews skip him (`production.ts canWork`: no second shift).
- He leaves (toast to the owner `toast.shop_keeper_left`) when he is knocked out, turns hostile, is hired by a player, moves village, or the shop closes / is no longer a Shop; "Let him go" sends him home (back to his village life). Every NPC flag points at a shop that really employs him (stale flags are cleared on the next tick).
- Tests: `tests/lead-shop-keeper.test.ts` (6: rules and preference, no double shift, ×1.5 and the 10 % share with an exact ledger, walking to the counter inside a real RoomSim tick, leaving / stale flags, read model), e2e `tests/e2e/lead-shop-keeper.spec.ts` (EN + RU: real tap Hire → he heads to the counter and stands there; the keeper row fits above the footer at 956×440; Let him go).

## G-4 — village needs board (LEAD)

`shared/village-needs.ts`, UI: the **Needs** tab of the village board (`client/src/ui/panels/needs-ui.ts`, first tab, with the open count). Every village wishes for **3 goods it cannot make**: the outputs of workshops it does not have (`data/production.json where`), never one of the seven village trade goods (the counter already trades those; a premium here would let a player buy at the counter and give the same unit back for more). Prices therefore differ by village: rope is wanted where there is no ropewalk.

| Rule | Value |
|---|---|
| Wishes | 3 per village per `NEED_PERIOD` = 3600 s of play; deterministic from the world seed + village + period (no list is saved, every client and the server agree); only the progress is saved (`market.needs`, kept on a market rebuild) |
| Amount / pay | qty = 80 coins of catalog value (3…40 units); pay = max(fair + 1, round(fair × 1.5)) per unit |
| `needDeliver {villageId, item, qty, txId}` | at the village; plain goods from the bag; paid at once from **the village treasury** (refused and nothing moves when it cannot pay); the goods are used up by the village (a sink); no XP; replay applies once |
| Finished wish | relation with the village +5 (once) |
| Stalls (G-3) | villagers also buy a wished-for good from a stall near their village, at up to the wish price; it counts toward the wish |

Tests: `tests/lead-village-needs.test.ts` (5: pools exclude own workshops and trade goods, deterministic periods, delivery pays from the treasury with coins conserved, period reset, stall walk-ins fill the wish), the I2 fuzzer sends `needDeliver`, e2e `tests/e2e/lead-village-needs.spec.ts` (EN + RU, real tap, 956×440).

## Starting capital (LEAD, owner 2026-12-08)

`shared/start-capital.ts`. Owner: the capital matters less than **getting the server economy to a balanced state fast**. Before, every member started with 40 coins and a village treasury held 8–21 coins: a village could not pay for one wish (G-4) or a few counter sales, so the first hours were stuck. Now **every family member** opens with at least 150 coins of their own (money is per person, owner Q6) and **every village** with at least `max(60, 10 × residents)` (today 60–100; about 330 across four villages, ×6 the old 57).

**How the size was chosen (soak sweep, seed 7, coins/h of the novice / treasury at the end):** the starting treasury is a one-time transient, so it was sized to start the villages near the level an active world reaches by itself in about a day (mature scenario, 24 h: 430–500 total), but small enough that crafting still pays more than selling raw goods from the first hours (the ITEMS I7b rule, 6 h):

| village capital | mixed 3 h | mixed 6 h | crafter 6 h | mixed 24 h | mature 24 h treasury |
|---|---|---|---|---|---|
| none (old) | 283 | 279 | 326 | 277 | 430 |
| **10 / resident, min 60 (chosen)** | 335 | 310 | 326 | 287 | 496 |
| 15 / resident, min 100 | 349 | 323 | 326 | 292 | 546 |
| 20 / resident, min 150 | 371 | 354 ✗ | 326 | 298 | 711 |
| 50 / resident, min 300 | 497 | 441 ✗ | 326 | 328 | 1321 |

One-time and idempotent, a top-up that never takes anything: new worlds at creation (and `newGame` for its fresh villages), a member who joins later when they join, an existing world once on its next load (solo save: `market.capital` in the blob; room: the roster flag `cap`, which survives the seed-host rename, so a restored room stays byte-identical). A member or village already above the sum keeps every coin; nobody is granted twice. Tunable in one place (`CAPITAL`). Villagers' digest (WORLD W-C2b) re-recorded: a funded village acts on its money. Tests: `tests/lead-start-capital.test.ts` (4); `items-i7b` (6 h) unchanged and green.

## G-6 — standing in a village and the council seat (LEAD)

`shared/standing.ts`. The family's relation with a village (0–100, already raised by trade, delivered goods and finished wishes) gets a name and perks; nothing new is saved. 0 Stranger · 20 Acquaintance · **40 Friend** (wishes pay +10 %) · **60 Trusted friend** (+20 % and a 4th wish) · **80 Elder's friend** (+20 % and a seat on the council: `needCouncil {villageId, item}` chooses the **first wish** of the current period from the village's pool, once per period, saved as `market.needs[v].c`; the choice lapses with the period and with the standing). The extra pay comes from the village's own treasury like every wish (nothing is minted). UI: a Standing bar (with the next perk) and, at 80+, the "Village council" row at the top of the board's Needs tab. Tests: `lead-village-needs` (+2), e2e `lead-village-needs` council tap.

## Family brand (G-9b)
- One trade name (≤ 20 chars, cleaned) and one of 8 colours for the whole family: `shopBrand {name, color}`, saved in `market.brand` (kept by `ensureMarket`, so old saves and Family worlds are untouched).
- Any member who owns at least one shop may set it (a child too); an empty name clears it; the change log records who.
- Cosmetic and bookkeeping only: it moves no coin and changes no price or walk-in (the I2 ledger test proves it). `familyLedger` adds up every member's shops (income, upgrades, tills, best sellers) with one line per member.
- In the game: 📒 Ledger → 🏷 Family brand. The name and colour show on the shelf window, the Ledger head and the Stall chip of every family shop.

## Work shifts (G-5c)
- Owner request: working in a shop or a workshop teaches the trade, and a member can stand there himself instead of farming.
- **Counter** (`shopStand`): a family member (owner, or anyone for a family-shared shop) stands at the counter. While he is online and within 6 m he calls villagers in like a keeper (x1.5 walk-ins, no wage; no stacking with a hired keeper) and every unit sold (villagers and family buyers) is 1 XP in the trade of the goods: a recipe's own trade, else the resource's gatherer (wood: woodcutter, stone / scrap: miner, fibre / meat: forager, hide: tailor). One person per counter.
- **Workshop crew** (`jobShift`): a member in the village joins a workshop crew and works one job alongside it: +0.5 work speed (+0.1 per rank in that trade), 1 XP per finished unit in the recipe's trade. He earns no wage (the village still gets the escrowed wage as before).
- One post at a time (a counter shift and a crew shift end each other). A shift ends by itself when he goes offline or walks away, so an offline character never earns (no AFK farming).
- Shifts teach the basics only: XP stops at rank 3; mastery still comes from making the goods. Skills are stored per character (hero / Jacqueline), as before.
- Village (NPC) keepers and crews have no ranks in this game, so they earn nothing from it. Nothing is minted: only XP and work speed; the I2 ledger test stays exact.

## Mentor mode (G-7)
- A child (profile child) beside an adult who ranks higher in that trade learns MENTOR_MUL = 2 times as fast. The child still does the work for real: his XP only comes from units sold / finished; the adult's own XP is unchanged, and nothing is minted.
- Counter: one adult stands, one child may join him as the apprentice (button "Stand beside - learn", chip 🎓). The apprentice earns only while an adult is standing; when the adult leaves, the apprentice is released.
- Workshop crew: adult and child both join the crew (one helper per job, so two jobs for two helpers); the crew card shows "mentor beside you: XP x2".
- The bonus stops by itself when the child reaches the adult's rank; the shift cap (rank 3) still applies, so mastery is made by crafting.

### Graduation (G-7b)
A child who reaches rank 3 (the shift cap) in a trade while a higher-ranked adult mentors him (same counter, or the same workshop crew) graduates:
a toast for both ("you learned the basics" / "you taught the basics"), and a record `{kid, by, prof}` in `market.grads` (once per child and trade,
kept by `ensureMarket`, max 60). The family book shows a 🎓 row per graduate (`familyLedger(state).grads`). Nothing is minted.
`mentorOf(state, pid, prof, peers)` names the mentor (the highest-ranked adult peer); `mentored()` is its boolean form.
Quest hook for later: the record is the signal source for a story step "teach an apprentice" (not wired into the story chain: that is the story lane's content).

## Caravans (G-8a)
`shared/caravan.ts` (LEAD, economy half of GUILD-ECONOMY-1 §4.8). A hitched cart with goods on it slows its hauler: the load costs up to -30 % (linear in `cargoCount / CART_CAPACITY`),
weather multiplies (clear 1, fog 0.95, rain 0.88, storm 0.75) and in rain or storm off the road (world v2, `world2.roadAt` weight <= 0.3) the ground is mud (x0.88). Never below x0.55.
An empty cart, an unhitched cart, a cart left more than `CART_REACH` behind and a walker without a cart are never slowed. Read-only: `caravanInfo` is the read model (cart panel line
"Hauling: speed 55 % (storm)"), nothing is saved or minted. One hook in `create-game.ts` (LEAD block next to the horse speed). Far villages already pay more for the same goods
(`market.ts routeFactor` on trade packs; freight quotes use road metres); this is the cost side of that trade. Not here: road-quality data (WORLD) and Hardcore road bandits (COMBAT).

## Courier calling (G-8b)
`shared/courier.ts` (LEAD). A ladder of its own, not an entry of PROFESSIONS (gathering and the Skills window are untouched). XP only from REAL deliveries: a trade pack delivered
(`packDeliver`) or a freight job delivered (`frDeliver`). One delivery pays `road metres / 80` XP (1..25), up to +50 % for a big load (40 units), x1.25 when the cart really carried it;
the same route (either direction) again within 15 min of play pays a quarter, so two family members cannot ping-pong goods for XP. Road metres = the trail graph in world v2
(`routeLength`), straight x1.25 in v1. Ranks 0..5 on the profession curve (10 / 35 / 90 / 180 / 300 XP), titles Runner, Messenger, Courier, Pathfinder, Trailmaster, Road legend (RU/EN).
Perk: the cart slowdown of G-8a shrinks by 8 % per rank (rank 5 = 40 % less). Every mode, children included (they walk the route); nothing is minted; stored in `market.courier[pid]`
(kept by `ensureMarket`). UI: a Courier card and, under every route of the pack sheet (`pack-ui.ts`, and the market list in `e1-ui.ts`), "286 m · ~76 s · +4 courier XP" (time uses the
current load and weather). Hook lines: market.ts (packDeliver + ensureMarket), freight.ts (frDeliver), pack-ui.ts, e1-ui.ts; UI in `client/src/ui/courier-ui.ts`.

### Courier: explorer half (G-8c)

The Courier ladder also grows from exploring: the member who is first of the family to reach a village signpost earns 10 courier XP, a map place (`poi:`) 3 XP. A place is in `state.discovered` once per world, so it pays once and cannot be farmed; camp and region keys pay nothing; XP only (no coins). The Courier card shows «N places found». Code: `courierExplored` in `shared/courier.ts`, one marked hook in the discovery tick of `shared/create-game.ts`. Test: `tests/lead-courier-explorer.test.ts`.
