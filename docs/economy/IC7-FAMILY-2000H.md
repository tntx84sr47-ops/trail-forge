# Family economy safety — 2000 h soak (ITEMS I-C7)

Run: `node scripts/soak-economy.mjs --hours 2000 --seeds 1 --scenarios family --json …` (raw numbers: `docs/economy/ic7-family-2000h.json`). The short CI version is `tests/items-ic7-family-economy.test.ts` (36 h of each scenario, seed 3).

Scenarios (all in a Family world, through the real game commands):

| scenario | who plays | coins at start |
|---|---|---|
| `fam_absent` | nobody: the family is away, only the villages live | — |
| `fam_waste` | a wasteful player: buys from the village and dumps the goods back at once | 100 000 |
| `fam_sellall` | a child who sells everything and never buys | normal |
| `fam_buyall` | a child who buys everything and never sells | 100 000 |

## Result: nothing breaks

| scenario | violations | coins/goods minted | arbitrage | price range (min > 0, finite) | CPI start → end | village treasury | trades filled / sent |
|---|---|---|---|---|---|---|---|
| fam_absent | 0 | 0 | 0 | wood 0.8–8.8 · food 1.6–11.3 · tools 33.6–52.5 | 490 → 303 | 60 → 60 | 0 / 0 |
| fam_waste | 0 | 0 | 0 | wood 0.8–11.0 · food 1.6–11.3 · goods 24.0–30.0 | 490 → 316 | 60 → 50 100 | 15 989 / 23 993 |
| fam_sellall | 0 | 0 | 0 | wood 0.8–8.8 · food 1.6–11.3 · goods 24.0–30.0 | 490 → 318 | 60 → 8 | 5 / 16 812 015 |
| fam_buyall | 0 | 0 | 0 | stone 1.6–18.8 · food 1.6–11.3 · tools 33.6–52.5 | 490 → 321 | 60 → 100 031 | 914 / 14 000 |

- **Prices** stay finite and above zero for all 7 trade goods in every scenario: no price collapses to 0 and none runs away.
- **Nothing is minted or destroyed:** every village trade command is checked with the ledger (before and after). A trade either moves coins and goods both ways or changes nothing. A refused sale leaves the goods in the child's bag.
- **No negative stock, no invariant violation** in 2000 game hours.

## What the numbers say (no bug, notes for design)

- **Food out of stock ~100 % of the time** in every scenario. This is the existing baseline, not something family play causes: the 1000 h E12 soak (`e12-soak-1000h.json`, scenarios `none` / `solo`) shows the same 0.996–0.997. Villages eat all the food they produce. Worth a WORLD/ITEMS look at village food production, separately from this stage.
- **A child who sells everything earns almost nothing after the first hours** (5 sales filled; the treasury 60 → 8). The village buys with its own treasury, and once that is spent it stops buying. Safe (goods are never taken without payment), but a child may find it confusing: see the suggestions.
- **Big spenders feed the village treasury** (fam_buyall 100 k coins → treasury 100 031; fam_waste → 50 100). Coins move to the village; none appear from nothing.
- **CPI drifts down ~35 %** over the first days in every scenario, including the absent family. That is the village stocks settling from their seed values, the same as in E12.

## Suggestions

1. Family worlds: when the village treasury is empty, the stall says "the village has no coins right now — come back tomorrow" instead of just refusing (check what the stall shows today).
2. Let a rich village treasury (fam_buyall / fam_waste) slowly fund demand (E07 funded demand) so a selling child earns again.
3. Look at village food balance (baseline stockout ~100 %).
