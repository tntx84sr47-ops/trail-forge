# BAEL-05/06 — historical production and economic boundary (review only)

Parent #1056, REAL-1 #181. Exact inspected base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Existing Agent07 economics P0 and ITEMS own production changes, LEAD hot files; this is historical design, no competing runtime or balances. Preserve current save and release policy.

## Archaeological evidence
- University of Cadiz, Bernal et al. (2017): https://produccioncientifica.uca.es/documentos/5febd9e05ef7446310f9a8ea — excavated early imperial fish-salting works, organic evidence salted tuna and fish sauces.
- Eastern industrial units XI/XII study: https://rodin.uca.es/handle/10498/36555 — fish species used in processing, not evidence for a specific fictional operator.
- Archaeological museum exhibit: https://artsandculture.google.com/story/the-roman-city-of-baelo-claudia-and-the-secrets-of-garum/LwUxxcpUu1p3kw — amphorae, varieties and production context. No precise 117 CE recipe, wage, price or yield claimed.
- Amphora circulation study: https://www.cambridge.org/core/journals/antiquity/article/unpacking-roman-trade-a-quantitative-study-of-amphora-circulation-in-the-western-provinces/77A31AA8A0733DB0FBFD09B9D55A0759 — regional trade patterns changed across centuries; do not assume all historical routes were active in 117 or profitable. All fictional names and individual contracts H4.

## Existing economic surfaces (pinned blobs)
| Path | Blob | Existing role |
|---|---|---|
| shared/create-game.ts | cb6322515b3e1e87460d89fe5955268b3de8d762 | village trade, crafting and economy dispatch |
| shared/economy.ts | 27edf80a5ed1099070e95f992d2b88eefcef22b0 | supply/stock based price and trader quotes |
| shared/economy-hooks.ts | f8cf503fbaeac82937050dcd79a44c0d7ae0b051 | existing market tick hooks |
| shared/craft.ts | e6755e3aca28eff0e16038157647008d2cc8832b | recipes, mode and batch limits |
| shared/craft-chain.ts | d735c6c6c18914bc0fb1bd429f42b0ed7faff2f5 | multi-step planning, existing queue/reservation |
| shared/inventory.ts | 197a6b11b721da4e3f4cf12d183c8f3f550edd24 | stacks, grades and unique UID |
| shared/market.ts | ebf96dd695c940a754b7ab4b944c65991214a39f | village trade and treasury, packs, transaction replay, tick dispatch |
| shared/production.ts | 138ad8c7cf4e54d5c1f8435b58d43fbba2d7b00d | site jobs, crew, quote, claim |
| shared/contracts.ts | 3bc5af3c8f63fd28b3393a0b971247d29190039e | work order post/deliver/cancel/claim |
| shared/orderbook.ts | b6ae9c64f0533c33886a0be43defb74255a14185 | orderbook, reserves, fees |
| shared/freight.ts | 38a3d6809fad8ad90c700bd31577716938eb7bf3 | offer, cargo acceptance, delivery |
| shared/shops.ts | 88c347b5b9cb719b8ee3b4ef451ebacd14d19a62 | player stalls, NPC shoppers, existing limits |

## Chain and responsibilities
Fish landed -> fresh market or reserved processing input; salt sourced via lawful purchase/production; processing vessel and labor -> salted fish OR sauce (different recipe, no duplicate output); clay/fuel/pottery -> containers; filled containers -> storage -> freight contract -> market. H4 shop owners Mark (fish), Paul (boat repair), Lucia (pottery), Anthony/Claudia (factory/accounting), Rufus (trade); names use existing alias policy. Map QD01/07/14/19/24/27 to verified existing transaction results. First wage or sale is not a quest coin grant. If paying for NPC work, check payer ownership/funds and existing rights; no ownership of people or coerced labor mechanics.

Existing villageTrade handles only seven coarse categories wood/stone/fiber/food/hide/tools/goods; do not equate garum, fresh fish and amphorae with meat/scrap automatically. ITEMS should review catalog and compatibility, extend existing item/production definitions with distinct item IDs only if approved. Orderbook NPC support is limited (npcKey wood/stone); cannot assume fish NPC quotes exist. Existing shop rank and count constraints conflict potentially with unrestricted business aspiration: retain current caps/rules until owner approves changes. Do not add duplicate market. Seasonal live quote uses Date.now and map selection Florida/moontrail; historical profile needs explicit time/region policy, not real-world seasonal events by default. Do not silently alter existing economy balance.

## Illustrative design fixture (NOT historical recipe or runtime balance)
Assume abstract 10 fish units + 2 salt units + 1 empty container per packed batch; capacity in batch slots, duration, mass, actual recipe yield unspecified. One batch consumes each input once and creates one packed output; process losses/byproducts not modelled. No coin figures or real-world food preparation advice. Formula min(floor(fish/10), floor(salt/2), empty pots, free slots). Results from actual isolated JS arithmetic:
[
  {
    "name": "normal",
    "fish": 40,
    "salt": 10,
    "pots": 6,
    "capacity": 4,
    "batches": 4,
    "remainingFish": 0,
    "remainingSalt": 2,
    "remainingPots": 2,
    "packedUnits": 4
  },
  {
    "name": "wind",
    "fish": 10,
    "salt": 10,
    "pots": 6,
    "capacity": 4,
    "batches": 1,
    "remainingFish": 0,
    "remainingSalt": 8,
    "remainingPots": 5,
    "packedUnits": 1
  },
  {
    "name": "salt shortage",
    "fish": 40,
    "salt": 3,
    "pots": 6,
    "capacity": 4,
    "batches": 1,
    "remainingFish": 30,
    "remainingSalt": 1,
    "remainingPots": 5,
    "packedUnits": 1
  },
  {
    "name": "pot shortage",
    "fish": 40,
    "salt": 10,
    "pots": 1,
    "capacity": 4,
    "batches": 1,
    "remainingFish": 30,
    "remainingSalt": 8,
    "remainingPots": 0,
    "packedUnits": 1
  },
  {
    "name": "storage closed",
    "fish": 40,
    "salt": 10,
    "pots": 6,
    "capacity": 0,
    "batches": 0,
    "remainingFish": 40,
    "remainingSalt": 10,
    "remainingPots": 6,
    "packedUnits": 0
  }
]
Checks {"nonnegative":true,"fishConserved":true,"saltConserved":true,"potsConserved":true,"storageBound":true,"expectedCases":true} — 6/6 pass for authored fixture, not production code, game or historical measurements. Intended to validate dependency and reserve accounting before selecting recipe units.

## QA and next
1. Actual job quote -> reserve -> complete -> claim once; insufficient raw goods, salt, storage, payer funds and no duplicate payout. 2. Save/rejoin mid-job and cancel; refunds per existing production rules, no lost inventory or duplicate output. 3. Legitimate cross-region profit with freight/fees/transport risk, not same-market infinite loop; coordinate Agent07 existing test ownership. 4. Storm blocks catch/transport but does not delete paid cargo; explicit deterministic aging/spoilage policy only if existing support verified. 5. Two players competing for stock; stale quote, permission, grade and UID, accepted transaction logged. 6. Historical quest observes committed payment, names setting and camera switch unchanged. 7. Real private device capture. None of these runtime tests run here.

Next: ITEMS/LEAD inspect current catalogs, legal status/contract policy and historical calendar, choose one approved fresh-fish sale or work order, then one production job. Law BAEL-06 remains preliminary: research period-specific lease/ownership/wage/legal sources before scripting. No production hooks, prices, new inventory schema, actual historical region, merge or deploy. Suggestions #363: reuse funded existing transactions, distinguish seven commodity buckets from specific items, use actual committed receipt rather than extra quest rewards; avoid new generic market.