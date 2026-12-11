# HIST-DYNAMIC-QUESTS — world-generated opportunities with durable identity
Review only, parent #1056/#181. Source main 0f4b4d414f34faf1ab20c9f2eb82df5fa09a809e. Script c9d5d337c5b8c9055152dcd0d6b549283832471d, blob facb551224a1bc4a0afb83d376bda9c6cefff615. Existing STORY/ITEMS/ECON/WORLD/LEAD retain authority. No new quest engine, reward mint, item or persistent state.
## Source evidence
- shared/village-needs.ts 334a1ad03032f3ca7fdc76b6c6a32038f9d3d53a
- shared/standing.ts e36493e32aa2b7c2b7732bfaea8cc75262217543
- data/production.json 37aff50143d7b4da9fa079acacbcb685354da16d
- data/recipes.json 852722cfc163dd694dbf83ba654f2e1cc5d20f6b
- data/items.json 8caf8db1a47b5ff070a53959d15fa2a2931005cc
- data/villages.json 1668f6457592ae51910f292dd0c6d224be5974ce
- shared/market.ts 202d19663a477432504058b7e5d42fa1d4b0e3ee
- data/quests.json 39eb8aba16cc31690273a61db42a869115c1ab6f
Replayed committed copied selection helpers in V8, actual production recipe/item/village catalog subset, constant synthetic fair price 10 (identity testing only; no price or affordability claim). 3840 village × seed × period configurations, 3840 progress and 3840 reset checks, 3072 council choices, zero failed assertions. Trusted standing adds one wish without changing original prefix; council can choose a new first wish and reorder other wishes. In all 3072 tested choices outside the current list, at least one prior wish disappears even with synthetic partial progress; this is existing council selection behavior, not necessarily a bug. 5529 item overlaps across adjacent periods (counted per item, not number of periods); old progress resets with period. Catalog pools: lakeside 8, ridge 4, meadow 7, forest 5, florida-coast 12. Not historical map placement. No actual tickShops, needDeliver, game/API/room, pricing, Node or device test.
Current needs authority: deterministic seed/village/3600 sim-second period, paid from village treasury, consumed good sink, no XP, +5 relation at completion; current council chooses once/period. Current needDeliver command does not bind expected period/price, uses current open wish and current price. Review stale quote semantics before long-lived contracts, do not silently change legacy. Existing Q1 19 authored quests, once-per-world claimed reward keys and online-human policy; don't reuse these keys for recurring contracts or change reward policy. Legacy dialog project task distinct (see SOCIAL-RELATIONSHIPS-REVIEW.md).
## Proposed opportunity lifecycle
Observe actual authoritative need/event → show opportunity → player optionally accepts → bind to existing source occurrence or approved contract identity → revalidate availability, permissions and funds → perform existing action/receipt → reconcile progress → conclude or expire explicitly. No reward merely for clicking or reading. Proposed occurrence references need (village, period, item), project (village, building, stage), freight (existing delivery id), personal story (existing quest key). Read-only projection first; persistent reservation only with owners. Separate volatile notices from accepted obligations; preserve existing council and need expiry, show changed terms before committing; don't promise pay until approved settlement. No hard-coded rewards.
## 16 fictional scenario cards (not registered quests or historical facts)
| Opportunity | Trigger / source | Completion evidence |
|---|---|---|
| Shortage at workshop | existing need board | paid delivery |
| Market stock shortage | village stock / market | actual sale |
| Fisher needs replacement gear | approved existing need | actual trade or craft receipt |
| Pottery order | approved production input/output | actual job delivery |
| Caravan late | existing freight state | delivery receipt |
| Cargo exceeds storage | capacity / receipt | approved accepted quantity |
| Building unfinished | project shortage | material debit and stage |
| Repair after storm | actual damage / weather | repair receipt |
| Food shortfall | stock threshold | accepted food transaction |
| Merchant order | approved need | existing shop receipt |
| Tool apprentice | existing skill/work | actual craft completion |
| Help household relocate | approved story / custody | existing authorized transition |
| Return borrowed tool | approved unique custody | actual item transfer |
| Reconcile dispute | approved story choices | existing dialogue outcome |
| Discover route | approved exploration | existing discovery occurrence |
| Record local history | approved quest/discovery | existing journal entry |
Historical item names, sites and legal context gated by atlas and source ledger; no new IDs, rates, dialogue or rewards activated.
## Private acceptance (NOT RUN)
DQ01 deterministic real board; DQ02 unique IDs; DQ03 no trade goods premium loop; DQ04 trusted prefix; DQ05 council choice; DQ06 partly fulfilled wish displaced; DQ07 old period expires; DQ08 same item next period; DQ09 stale displayed price; DQ10 treasury short; DQ11 full and split delivery; DQ12 repeated tx; DQ13 same need via shop and board; DQ14 relation threshold mid-delivery; DQ15 failed delivery no debit; DQ16 save/rejoin; DQ17 two member simultaneous fulfillment; DQ18 replacement building project; DQ19 freight single receipt; DQ20 no reward on observation; DQ21 no duplicate authored quest reward; DQ22 late join existing policy; DQ23 family safety; DQ24 actual RPG/nadir display; DQ25 real device load; DQ26 historical evidence gate.
Next existing ECON/ITEMS/QA run DQ05–DQ09 on actual game, show volatile offer invalidation in read model first. STORY uses existing quest signals and receipt ownership; WORLD supplies approved state events. No runtime/main edits, merge, deploy, actual device validation. Suggestions #363: dynamic tasks project existing state, protect identity and clear expiry; no second reward or economy authority.
