# Agent07 ECON-PLAY stage6 — paid labor, tool servicing, hire ownership

Source pin: 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d (green base reported in #181 by agent01, not our CI result). Current main not independently resolved beyond this pin. Relevant blobs: create-game.ts cb6322515b3e1e87460d89fe5955268b3de8d762; inventory.ts 197a6b11b721da4e3f4cf12d183c8f3f550edd24; types.ts 64a29293c7ff7aebdd427381bc69c55c15ac7aa1; repair.ts 87e42258737e791c2d770619a2161341897e0706; quality.ts 8e0549fd9530b3991f8bd4b6aec1f71e375f5d95; production.ts 138ad8c7cf4e54d5c1f8435b58d43fbba2d7b00d; dialog.ts 13e9b1c5632c8ad36a20560f1b59a2a2241813a1; save.ts b9cf11e80c6045b27a4669d0592633932f463505; data/production.json 37aff50143d7b4da9fa079acacbcb685354da16d; data/recipes.json acdc324eb89f1946ae919267e92c7b363640f05b; data/plants.json 7f6d81b3163e90be5f136b8e6fbfef16d7b9b3a3; data/items.json 49b2f0449a0b4c87f5bf8db8597683343905cbf3.

## Existing workshop system, do not duplicate
production.ts has per-player jobs, output boxes and escrow; ten site kinds from data/production.json, 2 slots each, max 500 units and 3 jobs/member/site. Crew skill can alter speed, outCap/wear/availability can block. Actual isolated V8 execution of exact wageFor/wageDue with TS erasure, all ten site specs, job sizes 1/2/3/5/10/20/100/500 and each done=0..units: 6490 states, 0 failures (monotone due, due<=reserved, final due==reserved). Not full job payment or treasury conservation test.

| Site | 20-operation wage | output count | recipe nominal seconds |
|---|---:|---:|---:|
| sawmill | 4 | 40 | 40 |
| tannery | 6 | 20 | 60 |
| ropewalk | 3 | 20 | 30 |
| weaver | 6 | 20 | 60 |
| kiln | 8 | 40 | 80 |
| mill | 3 | 40 | 40 |
| bakery | 6 | 20 | 60 |
| smelter | 12 | 20 | 100 |
| brickworks | 5 | 40 | 80 |
| forge (default iron rod) | 10 | 40 | 80 |

Raw inputs not included in wages, nominal times not wall-clock ETA. Existing jobClaim checks plain row identity and cap, retains unclaimed box output; reuse this no-loss policy as reference, not a new system. jobCancel refunds reserve/escrow. jobClaim claims tx before partial delivery, retry must have fresh tx once bag has space. Verify UI semantics with ITEMS (not yet a defect).

## Tool servicing math
Exact repairQuote executed with real grade multipliers, baseDurability=100 (axe/pick/hammer from data/items.json), base scrap=4, no sidegrade. repair.ts adds wood ceil(scrap/2), at least1 for positive restore, and field kit only for field. Complete breakdown:
| grade | max | full workshop scrap/wood | field target | field scrap/wood + 1 kit |
|---|---:|---|---:|---|
|0|100|4/2|50|3/2|
|1|115|5/3|57|4/2|
|2|130|6/3|65|5/3|
|3|150|8/4|75|6/3|
|4|175|11/6|87|8/4|

One durability point restoration costs 1 scrap+1 wood at all five grades in workshop. 100->175 durability and speed factor 1->1.22; wear one point per toolCycle, grade effect scales units per cycle not necessarily literal elapsed seconds. Full repair material cost per 100 points rises from 4 scrap+2 wood to ~6.29 scrap+3.43 wood. Repair batching can matter; actual net benefit needs gather tier/node yield, opportunity cost and replacement/resale, not arbitrary price buffs. Family broken fallback returns 1/1; Classic/Hardcore 0/0. Do not infer free tool on new origin.

## Hire delivery ownership risk (P0 multiplayer acceptance)
dialogHireConfirm takes materials from acting player inventory via command(playerId)/withPlayer, credits village stock, sets shared n.hiredT and mood; no owner recorded in this path. NpcState has hiredT/hireWorkT but no hire owner on inspected fields. World-only scope updates hire following p.position and delivery state.inventory; withPlayer runs other online members with player scope only in api.tick. Current payout target is active slice, not necessarily payer. Existing keeperStep and production owner records distinct. Confirm actual host/RoomSim behavior and intended family-sharing policy before a production fix. If sharing explicitly intended, UI and command authorization should state it rather than silently attribute to wrong character.

Actual isolated execution of exact hire node delivery block from create-game.ts and exact addItem from inventory.ts (TS-erased), actual DROP_FOR from plants.json. Synthetic two bags and active slice; mock rng.next=.5; hire owner externally supplied to oracle/candidate. Five resource kinds, hirer dad/kid/missing x active dad/kid = 30 scenarios. Existing 10/30 ownership/no-loss cases pass; candidate in-memory changes if(node) to if(node && ownerBag) and addItem(state.inventory,...) to addItem(ownerBag,...), 30/30 pass. Example kid hires, active dad: baseline dad+3 wood/kid0, candidate dad0/kid+3. Missing owner candidate leaves node unchanged. This tests routing alone, not actual stored owner, worker following, expiry, server, migration, multiplayer or persistence. No claim of theft/duplication in actual game.

Proposed owner contract for LEAD/ITEMS/Agent05: record payer ID with hire on authoritative command, route movement/proximity/gather bonus and delivery/toasts to validated owner slice, preserve no-loss bag handling; no automatic assumption that host owns unknown legacy hire. If missing/offline owner, pause delivery or use existing owner mailbox policy after approval; do not debit node until a destination exists. Expiry/remove/rehire/save/rejoin behavior and replacement of existing hire require owner decision. Existing hireCostFor = 3 days (360 game sec), resource pay 20 food, 5 tools or 12 other. Work period 6s; 60 is theoretical upper bound, actual tick, travel, resources, expiry reduce it. No exact income guarantee. No hot-file edit or new worker system. Actual acceptance: two-player real commands, both directions, payer debit/village credit/recipient exclusive, node and output conservation, correct toast pid, all resource types, full bag, repeated confirm, offline/expiry/rejoin, old save, keeper unaffected, no free worker at origin. Agent04/05/LEAD coordinate.

## Status and handoff
No runtime code, main, merge, CI dispatch or deployment. No project Vitest/browser/device this turn. Prior stage4 partition pricing and stage5 held resale remain review-only. Suggestions #363: use current production escrow/box system as no-loss reference, fix hired ownership only after actual contract test; evaluate profit at actual gather/market prices and preserve current profession rewards. Next exact private checkout with owner approval, focused real hire + held sale + cancel + seasonal quote acceptance; do not count other agent CI as ours.
