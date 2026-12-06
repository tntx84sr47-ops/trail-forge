# Offline mode economy — proposal (ITEMS I-B3)

Status: **PROPOSAL for the owner to approve. No code.** Written by ITEMS (claude4), 2026-12-06.
Inputs: `docs/PLATFORMS.md` (offline single-player postponed, owner 2026-12-06; "How offline single-player can work in Godot"), `docs/STRATEGY-2026-12-06.md` item 3, `docs/ECONOMY.md`, and the economy code in `shared/`.

## 1. The idea in one paragraph
An offline world is a **separate local world on one device**, like a single-player Minecraft save. Nobody else trades in it, so the economy is **NPC-only**:
- hub villages, their counters and the caravans are the whole market;
- the game rules are the same TypeScript in `shared/`, run on the phone or PC instead of the room server.

**Nothing moves between an offline world and an online world**: no characters, items, coins, skills or quality. That is the only way to rule out duplication and cheating (a local save can be edited or copied).

## 2. Owner decisions this needs (yes / no, or a choice)
1. **Offline = its own world, no transfer to online, ever.** Recommended: **yes**. Any transfer, even one way, invites save editing.
2. **Offline worlds are family-safe like Family mode** (non-violent, calm / capture / defeat). Recommended: **yes**. Hardcore offline could come later as a separate switch.
3. **The same rules and numbers as online** (prices, quality curve with 75 % Legendary at full mastery, repair, weight). Recommended: **yes**. One rule set means one set of tests, and nobody learns two games.
4. **Time while the app is closed:** catch-up capped like today (villages / production up to the existing caps, labor regen on import), not "the world runs for a week". Recommended: **yes**.
5. **Order book offline: keep it NPC-only, or drop it.** The lead's note in `docs/PLATFORMS.md` says "no global market or orderbook" offline. This proposal agrees there is no *global / player* market, but suggests keeping the per-hub book with only NPC quotes (villages + caravans), shown through the LITE trade window — it is the same code as online, costs nothing, and gives a solo player prices that move. Recommended: **keep it NPC-only**; if the owner prefers the simpler offline game, hide it and leave village counters + traders (section 3 then shows "Off" for the book).

## 3. What changes vs online

| System (file) | Online today | Offline proposal | Why |
|---|---|---|---|
| Player order book (`shared/orderbook.ts`, E05–E09) | Escrowed bids / asks per hub; villages quote wood / stone on first use; caravans quote wood / stone / ingot from minute one (I-A1) | **Kept, but only NPCs are counterparties:** village quotes + caravans. The LITE trade window (I-A2) is the default view; the depth view stays behind "Full exchange". | The book is already deterministic and conservation-checked. With caravans it always has a counterparty, so there is no "empty book". |
| Village counters (`shared/market.ts` buy / sell, spread) | Buy / sell at the village with spread and stock | **Unchanged.** | NPC-only already. |
| Wandering traders (`shared/economy.ts` traderQuote / traderSold, E12b) | Shared price that drops as people sell and recovers over time | **Unchanged**, per world. With one player the recovery timer matters more. Suggest the same numbers first, tuned with the soak below if selling feels too easy. | Same rule, smaller crowd. |
| Caravans (I-A1) | Refill every 5 min up to a cap, minted and tracked in `book.carMint` | **Unchanged.** They are the main source of goods a solo player cannot gather yet (ingot). | They were designed for a lone buyer. |
| P2P exchange, family store, parcels / postage (`market.ts`, e1) | Between members of a room | **Off** (one player). Family store stays as the player's own chest. | No second player. |
| Work orders (`shared/contracts.ts`, E10) | One member posts "bring N items, P coins each", another delivers | **Off for players.** Optional later: villages post work orders (NPC poster, paid from the treasury). | No second player; an NPC poster would keep the "chores" loop for kids. |
| Freight (`shared/freight.ts`, E11) | One member pays another to carry goods | **Off.** The player carries their own goods (trade packs, horse saddlebags with tack, I-Q3). | No carrier. |
| Production / sawmill (`shared/production.ts`, E08) | Owner's inputs + wage to the village treasury, catch-up ≤ 1 h per tick | **Unchanged.** Catch-up on load uses the existing cap. | NPC workers already. |
| Crafting, quality, repair (`craft.ts`, `quality.ts`, `repair.ts`) | Mastery curve, 75 % Legendary at full mastery, broken gear always repairable | **Unchanged.** | Owner decisions apply everywhere. |
| Boss rewards (`shared/loot.ts`, OD-1 / OD-1b) | Coins + materials + graded gear chance, hourly soft cap on coins | **Unchanged.** The soft cap matters most offline (no market to absorb farmed coins). | Stops boss-farming from breaking a solo economy. |
| Labor points (`create-game.ts`, offline regen on import) | Regenerates while away (wall clock) | **Unchanged.** | Already designed for a closed app. |
| Saves (`shared/save.ts`, migrate) | Room snapshot on the server; family worlds never deleted | **Local save on the device** with the same format and migrations. Offline worlds are never auto-deleted or broken by updates, like family worlds. | Same guarantee the owner gave for family worlds. |

## 4. What stays exactly the same (no new code)
- Every rule in `shared/`: prices, fees, escrow, the ledger and invariants (`shared/invariants.ts`), the quality curve, repair, weight, horse tack and saddlebags.
- The LITE / FULL interface tiers (I-A2): a phone gets the simple trade window offline too.
- Conservation: the offline ledger is checked by the same `ledger()` / `ledgerDiff`. Caravan goods and coins are explicit mints (`book.carMint`); nothing else creates value.

## 5. Risks and how the proposal handles them
- **Inflation with one player** (coins pile up, nothing to buy):
  - village treasuries are finite;
  - caravans have caps;
  - the trader price drops as you sell;
  - boss coins are soft-capped.

  Proposed check before release: run the existing soak script in an offline-like scenario (`scripts/soak-economy.mjs --scenarios solo` already models one adult) for 200 h and compare coins / hour with online solo. **Done — section 8.**
- **"I want my offline progress online."** Answer by design: separate worlds. Optional later, a purely cosmetic "explorer badge" for the online profile that grants no items. This is an owner call.
- **Cheating offline** (editing the save): harmless by design, because nothing leaves the device.
- **Kids alone offline:** Family-mode rules (non-violent, no PvP) by default (decision 2).

## 6. If approved — the work, in small stages (for the lead to schedule)
1. **WORLD / lead:** an offline world type in the save header (`offline: true`), created from the start screen; no room server; the same `createGame` runs locally.
2. **ITEMS:** an offline flag hides the P2P exchange, family-store sharing, work orders, freight and parcels (UI + command refusal with a clear message). Order book in NPC-only mode (already true in practice: players are absent). Tests: the ledger over a 200 h offline soak; caravans and villages keep the book liquid.
3. **ITEMS (optional):** village work orders (NPC poster) to keep the chores loop for children.
4. **Lead:** guarantee that an offline save never imports into an online room and vice versa: different header, refused with a message.

## 7. Open questions for the owner
- Should an offline world have family companion NPCs (so it still feels like a family game), or be pure solo?
- One offline world per device, or several slots?
- Hardcore offline: never, or later behind an adults-only switch?

## 8. Measured: 200 h economy soak, one player vs three (I-B3b, 2026-12-06)
Command: `node scripts/soak-economy.mjs --hours 200 --seeds 7,1,4242 --scenarios solo,coop,mature --json docs/economy/ib3b-soak-200h.json`. Economy only: scripted players act through real commands, and gathering is a model (240 wood + 120 stone per hour). `solo` is one adult, the closest existing model of an offline world. `coop` is 3 players (2 adults + 1 child) doing the same; `mature` is 3 players using the exchange, sawmill and work orders. Family mode in all of them.

| Scenario (3 seeds) | Coins / hour, first player | Coins minted in 200 h (all players) | Price index end (start 1.0) | Village treasuries end | Invariant violations / free coin loops |
|---|---|---|---|---|---|
| solo (1 player) | 160.9 – 161.1 | ≈ 32 200 (all from traders) | 0.64 – 0.65 | 36 – 69 | 0 / 0 |
| coop (3 players) | 159.8 | ≈ 52 800 | 0.62 – 0.65 | 74 – 100 | 0 / 0 |
| mature (3 players, exchange + sawmill) | 12.9 – 24.1 | ≈ 52 200 – 52 700 | 0.62 – 0.65 | 4 453 – 4 765 | 0 / 0 |

What this says for the offline proposal:
- **A lone player earns at the same rate as an online newcomer** (≈ 161 vs ≈ 160 coins per hour). The trader rule (price drops as you sell, recovers over time) caps a solo player as it caps a crowd, so offline does not inflate faster per player. Same numbers offline is safe (decision 3).
- **No duplication or free-coin loop** in any run (ledger and invariants checked every hour). The rules that guard online also guard offline.
- **Thin village treasuries in a solo world** (36–69 coins after 200 h vs thousands in `mature`). Villages fill their treasuries from production wages and work orders, which a solo player uses less. So the counters can buy little from a solo player, and traders stay the main coin source. That is fine for a family game, but if offline should feel richer, the lever is the villages (production / NPC work orders, section 6 stage 3), not more coins from traders.
- **Not offline-specific:** the "food stockout" (≈ 98 % of village-hours) and the price index falling to ≈ 0.65 happen in every scenario, online included. The stockout means villages have **no meat to sell above their own reserve** (`shared/economy.ts` `sellableAmount` keeps max(6, 3 × population) for the villagers), not that villagers go hungry. For a solo offline player that means food comes from hunting, farming and traders, not from village counters. If the owner wants villages to sell food, that is a village-production tuning (WORLD villages sim), not an offline rule.
- **Limits of the model:** no boss loot, crafting resale or horse trade in these three scenarios (`crafter` / `master` cover crafting separately), and gathering is a fixed model. Before an offline build ships, run the same soak again on the offline flag (section 6 stage 2).
