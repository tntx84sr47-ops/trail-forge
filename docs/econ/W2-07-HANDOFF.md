# W2-07 ECON-FIRST-HOUR — handoff to #01 (ITEMS, 2026-12-11)

Packet: `coord/next-agents-20261210-wave2/07.md` (PR #1081), steps 1–7. Full receipt with numbers: `docs/econ/FIRST-HOUR-RECEIPT.md` (stages 1–7).
Baseline: main at the start of W2-07 (2026-12-10); this stage branches from 6bb75539.

## The route today (replayed after every fix)
`tests/items-w207-route.test.ts` (stage 8) runs it in one go: a new v2 world (seed 42), Family and Classic, off-season and in the harvest festival. Only the game's own commands are used.
1. Walk to a tree outside the camp sign's reach and chop it with the starting axe.
2. Make planks.
3. Walk to the nearest village (Meadow) and sell 10 wood «up to the treasury». The part that fits is paid at exactly the price the market row shows.
4. Buy food at the shown price.
5. Craft a hammer, then walk to the nearest village that can pay for it and sell it there. The crafted hammer goes; the starting one stays.
6. Save code → load into a new game. Every trade replayed after the load pays nothing.
7. Walk on to a third village and sell again.

Over the whole route no coin is made or lost (player + villages ledger), items move only by gather, craft, trade and village production, and uids stay unique.
The same steps with real taps at 956x440: e2e `items-w207-first-sale`, `items-w207-craft-sale`, `items-w207-reload`, `items-w207-harvest` and `items-w207-market-chip`.

## Exact changes (all ITEMS files unless noted; no price, treasury or reward was changed)
| Stage | PR | Change | Kind |
|---|---|---|---|
| s1 | #1204 | The Market / Exchange window followed the RU/EN switch only after a reload; now it redraws (`e1Signature` has the locale). | UX bug |
| s2 | #1218 | A sale bigger than the village treasury is filled up to what the treasury can pay (`sellFit`, `upTo`). Before, it was refused whole. | UX; no new coins |
| s3 | #1231 | Villages could never take back a hammer the player owned: unique tool rows were invisible to the market. Now the market takes plain units first, then like-new tools, newest first (`shared/market-take.ts`). The sold uid goes to `market.uidOut`. | bug |
| s4 | #1265 | Every reload reset all villages (treasury, stock, projects), and the reset treasuries were free coins. The save guard now accepts null where the type allows it and checks a v2 save against a v2 world. | data-loss bug, free coins |
| s5 | #1302 | Harvest festival × trader skill stacked into a buy→sell money loop: +17 at rank 3. The festival is now a bonus that does not stack with the skill: a trade gets the better of the two. The ×n buttons show the festival price the trade charges. | money loop |
| fix | #1305 | `items-i10` historic fixtures load into a game with the fixture's world version (main was red after FIN-4 #1294). | test |
| s6 | #1312 | Processing chains: no counter → craft → trader loop in a new world. The two bounded ones (flooded arrows +2 per 10; mastery waxed boots +30 per 10) are held as test ceilings. | proof, no code |
| s7 | #1318 | The village market was a dead end: only reachable via ☰ Menu → Trade → Market, with a wrong hint. It is now «🪙 Market» in the village near-action column, and the hint names it. | first-hour dead end |
| s8 | #1322 | The route replay above, plus this handoff. | proof |

## Balance decisions waiting for the owner (nothing was rebalanced)
1. **Village treasuries never earn.**
   - Four treasuries hold 330 coins in all; the starting bag is worth about 300 at village prices.
   - One 5-wood sale leaves Meadow with 14.
   - With nobody trading, the world's coins stay at 480 for 60 minutes.
   - Options: (a) villages earn slowly from production or caravans; (b) bigger opening treasuries. (c), the partial fill, is done (s2).
2. **Village raw prices collapse after 1–2 h.**
   - Villages build storage (stall cap 40 → 350) and fill it themselves.
   - 5 wood fall from 52–66 to 3–5 coins.
   - Options: cap self-production, raise village demand, or keep it (s6 table).
3. **Mastery reward size.** A master's Legendary waxed boots earn +30 coins per 10 over the counter-bought inputs at a deep flood. This is designed, throttled by trader saturation; keep or tune.
4. **Village fiber stock jumps (I-H13, 2026-12-13).** (Hide did not move by ≥ 0.5 in the same run.)
   - A hub's fiber stock can jump 10 → 51 in 40 s, and the counter price follows (5.6 → 1.0 coins).
   - Measured on 5 room worlds × 10 min, all hubs: who moves fiber in `shared/villages/sim.ts` (WORLD's file).
     - Caravans between villages: up to 20 units arrive or leave at once. In all: +138 on 15 arrivals, −95 on 11 departures.
     - Builds: chunks for the next stage, −200 on 40 takes.
     - Villagers' gathering: small steps, +193 on 127 trips.
   - Since I-H10 (PR #1445) the exchange caravan follows these jumps at once, so they are no longer a free profit loop.
   - Options: (a) keep it (lively prices); (b) WORLD splits a caravan load into a few smaller deliveries; (c) the counter price reads a short running average of the stock instead of the stock itself (ITEMS can do it in `shared/market.ts`, a price change).

## Open blockers and findings, by owner
| Owner | What | Where it is filed |
|---|---|---|
| WORLD | The first two trees at spawn are inside the camp signpost's use radius, so «chop» opens Travel. | inbox-claude NOTE 2026-12-10 |
| Story lane | The New Life origin (14-year-old hero, half a sack of potatoes, 0 coins) is not in the code. Its receipt cannot be run; legacy start grants are untouched. | receipt stage 3 |
| Grok / Cursor | The coin pill (`hud-wallet.ts`) does not redraw on the RU/EN switch: «150 coins · Score» stays English until the purse changes. | inbox-grok NOTE 2026-12-11 |
| #06 HUD | «Ride» / «Trader 100%» bubbles cover the right quest chip and the minimap edge. The near-action column covers the woodcutter rank label in villages. | inbox-claude NOTE 2026-12-11 |
| ITEMS (done) | A hammer bought from a village was a plain unit; a crafted one a unique row. Fixed: I-H2 (PR #1326), audit of the other paths I-H3 (PR #1330). | receipt stage 3 |
| ITEMS / owner | The first tree takes about 28 s of held Action; a «keep holding» cue would help the kids. The gather ring lives in hud.ts (hot), so this needs a LEAD hook. | receipt stage 7 |

## Definition of done (packet) — status
- Real first session with no dead ends: yes. The market dead end is fixed (s7); the signpost tree is filed with WORLD.
- Honest first earning: yes (s1–s3), coin for coin from the treasury, no replay pays.
- Wealth, uid and stock survive save/load and rejoin: yes (s4, s8).
- Actual transactions checked, not proxy grids: yes (s5, s6, s8).
- Legacy vs New Life kept apart: legacy untouched; New Life is not in the code (story lane).
- No second economy and no hidden rebalancing: yes. Every value question above waits for the owner.
