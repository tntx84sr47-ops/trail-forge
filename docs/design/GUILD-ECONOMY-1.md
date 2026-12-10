# GUILD-ECONOMY-1 — professions, shops and trade, the way "The Guild" does it (LEAD proposal, 2026-12-08)

Owner ask (Viktor): "for professions and shops build a system like the game The Guild — that niche is opened up very well there. Look at how they did professions, crafting, economy, and make your own proposals." This is a **proposal for owner review, not code**. Nothing here changes the save or any rule; every stage is its own PR.

## 0. Owner decisions (Viktor, 2026-12-08) — these replace the open questions below

1. **Children may own a stall** (the parent's cap from S-fe1c8bb still applies).
2. **Shop tier = the shop's own upgrade level**, and each upgrade also needs the owner's profession level (rank). Not village size.
3. **Anyone learns everything**: no calling choice. The four callings in 4.1 become a descriptive grouping only; the visible part is the rank title (G-1, done).
4. **No rent.** Players build their own shops (a real building: same building rules and materials as NPC shops), so there is no fee to the village treasury; the money sinks are the build materials and upgrades.

## 1. What The Guild does (sources and honesty)

Public pages I could read through search snippets only (the fetch tool could not reach those hosts), plus general knowledge of The Guild 2. Fan-wiki details may differ between Guild 2 and Renaissance. Not verified: the full list of titles/ranks.

| Idea in The Guild | What it gives the player | Source |
|---|---|---|
| **Four classes** (Patron, Craftsman, Scholar, Rogue); the class + level decide which buildings you may own and which special actions you have | A clear identity and a reason to play a different family member differently | Guild 2 fan wikis (Classes, Professions) |
| **Profession tiers** per building, e.g. Baker: Bake Shop → Bakery → Pastry Shop; Thief: Smugglers' Hole → Den → Guild | A visible ladder; each tier unlocks goods and actions | Renaissance wiki |
| **Production chains**: mine → ingots → fittings → silver chain; some finished goods also have a direct use (reputation, gifts) | Depth: a good is a chain you can join at any step (buy the middle, sell the end) | Europa 1410 dev diary |
| **Markets and trade**: carts, far trade cities, longer = riskier; markets are central to play | Geography matters; a trip is a decision | The Guild 3 site / patch notes |
| **Upgrades** raise production and appeal; spending more than you earn lands you in debtors' prison | Investment with a real downside | Europa 1410 dev diary |
| **Village vs city rule**: villages only small businesses, cities the higher tiers | A reason to move and grow | Guild 3 patch notes |
| **Council and titles**: reputation, council posts (Treasurer, Tax Collector), family title Commoner → Yeoman | Social goal on top of money | Guild 3 guide, Guild 2 blog |
| **Dynasty**: the family goes on, heirs inherit the business | Long arc, fits a family game | The Guild series |
| **Employees**: you hire workers for your buildings | Scale without micromanaging | The Guild series |

## 2. What Trail Frontier already has (so we do not rebuild it)

Read from `docs/ECONOMY.md` and `shared/`: five learned-by-doing professions with ranks 0–5 (I8); village production sites with real NPC crews, wages into the village treasury, quote before a job (E08/E09/E08b); work orders / contracts (E10); freight between villages on foot with collateral (E11/E11b); wandering traders as one online market with a price that falls per unit sold and recovers (E12b); funded village treasuries (closed economy, nothing minted, E0); graded items and quality (I5–I9); a 1000-hour economic soak (E12). **Missing against The Guild: player-owned shops, a visible career ladder with titles, chains you can see, per-village supply and demand, reputation, apprentices, caravans.**

## 3. Fit with the owner rules

- **Family / Classic are non-violent**: no Rogue class that steals. The fourth calling is the **Courier / Explorer** (routes, maps, peddling), no theft in any mode; Hardcore may add road bandits as an event, never a class.
- Nothing is ever deleted; broken gear stays repairable. **No debt and no prison**: our escrow-everywhere model already makes overspending impossible, so "risk" comes from weather, mud and time, not from losing the family's world.
- Offline players' characters are invulnerable and their shops keep selling safely; family worlds are never auto-deleted or broken by updates.
- NPC and player shops follow the same building rules and materials (owner rule): one shop component, two owners.
- No guns; UI stays RU + EN, one close control, big icons (owner: "simple and intuitive").

## 4. Proposed system: "Trail Guild"

### 4.1 Four callings (not locks, a path)
Anyone can learn everything (as in I8), but the **calling** a member chooses at 'Journeyman' gives their shop and bench a specialty bonus and a title.

| Calling | Spirit | Professions | Buildings |
|---|---|---|---|
| **Maker** (Craftsman) | goods | smith, tailor, carpenter, mason | workshop, forge, loom |
| **Hearth** (Patron) | food and comfort | farmer, baker, innkeeper, fisher | bakery, inn, orchard stall |
| **Lore** (Scholar) | knowledge and care | herbalist, healer, cartographer, teacher | herb house, infirmary, map room |
| **Courier** (the non-violent "Rogue") | movement | trader, courier, horse-breeder, scout | cart, stable stall, post office |

### 4.2 Career ladder (extends I8, same ranks 0–5, so no migration)
Apprentice (0–1) → Journeyman (2) → Master (4) → Grandmaster (5). Each step unlocks something you can see: rank 2 a **stall** slot, rank 3 a **shop**, rank 4 a **Master's mark** on what you make (ties to the 75% Legendary at full mastery owner decision), rank 5 a **signature item** and a title in the village. Titles are displayed on the profile and on the shop sign.

### 4.3 Player shops (the missing core)
- **Stall → Shop → Emporium** (like Bake Shop → Bakery → Pastry Shop). A shop is a real building with a real container as the shelf; items are listed at the owner's price, bounded to a band around the base value (anti-grief, no 1-coin / 9999-coin games).
- NPCs and other players buy; **offline the shop keeps selling** (same pure-arithmetic catch-up as production jobs), coins go to a **till box**, claimed in person (nothing teleports).
- **No rent** (owner 2026-12-08): the shop is built by the player like any building; materials and upgrades are the sink.
- **Upgrades** raise shelf slots and footfall ("appeal"); no debt, an upgrade is paid up front.
- Family: a child's lemonade stall, capped by the parent (links S-fe1c8bb) and never shown to strangers outside the family world.

### 4.4 Chains you can see
A "what is this for / what makes this" graph on every item card (raw → intermediate → final → use). Finished goods with a direct use besides selling: gifts raise village reputation, goods feed quests. Chains already exist in `data/recipes.json` and `data/production.json`; this is a read model plus UI, no new rules.

### 4.5 Per-village supply and demand
Today the price falls per unit sold to wandering traders (world-wide). Add a village **needs board**: each village wants 3–5 goods this season, pays a premium for them (funded from its treasury), and its shop prices drift with its stock. Small villages can only host stalls, a town hosts shops and emporiums (the Guild "village vs city" rule).

### 4.6 Reputation and the council
Delivering goods and finishing work orders raises **standing** in that village: discounts, access to higher shop tiers, then a council seat that decides the village's next need or festival. Non-violent, no taxes on children.

### 4.7 Apprentices and employees
- **Mentor mode**: a parent and a child work the same bench; the child still crafts for real (so I8 "no child labour / no hired XP" is intact) but gets a shared-bench bonus. Quest: "teach the apprentice".
- **Hired villagers** staff a shop shelf or a bench slot for wages from the owner's coins; they use the E09 crew rules (never a child or elder).

### 4.8 Caravans and the Courier calling
Carts carry bulk (weight, not teleport), slower on mud and in rain; weather and road quality (WORLD) are the risk. Far villages pay more for the same goods. Hardcore only: road bandits as an event, never in Family or Classic.

### 4.9 Dynasty and the family brand
Shop name, sign and colours are the **family brand**; the shop and its title pass to the next family member; one tap "Ledger" screen shows income, costs and goods sold in plain language.

## 5. Stages (each one PR; the first three are the core)

| # | Stage | Lane | Needs |
|---|---|---|---|
| G-1 | Career ladder: titles on the Skills window (ranks already exist), RU/EN — **DONE** (`shared/guild-titles.ts`) | LEAD | no save change |
| G-2 | Chain viewer on item cards — **DONE (LEAD)** (`shared/item-chain.ts` read model, `client/src/ui/item-chain-card.ts`: closed «⛓ Chain» fold in the bag card: made from (have/need, depth 3), village workshops, used for, usual price); recipe-card variant still open | LEAD | none |
| G-3 | **Player stall** v1 — **DONE** (`shared/shops.ts`, `shop-ui.ts`): a crate the owner built becomes a stall; bounded price band; till claimed in person; offline walk-in sales; children may own; no rent. Graded stacks and unique pieces (tools, gear) on the shelf = **G-3b DONE**; shop tiers and upgrades = G-5 | LEAD | none (rides on the build) |
| G-4 | Village needs board + per-village prices — **DONE** (`shared/village-needs.ts`, board tab Needs): 3 wishes per village per hour of play, only goods it cannot make, premium paid from its treasury, stalls sell to it too | LEAD | none |
| G-5 | Shop tiers and upgrades — **tiers DONE** (`SHOP_TIERS`, `shopUpgrade`: Stall 12 / Shop 16 / Emporium 20 shelves, ×1 / ×1.5 / ×2 walk-ins, rank 0 / 2 / 4, paid up front, coins to the village); hired shopkeeper **G-5b DONE** (`shopHire` / `shopFire`, `shop-keeper.ts`: an adult villager stands at the counter, ×1.5 walk-ins, 10 % of villager sales stays with his village) | LEAD (taken from ITEMS, lane silent) | G-3 |
| G-5c | Work shifts — **DONE** (`shared/shop-work.ts`): stand at the counter or in a workshop crew; trade XP up to rank 3, keeper-like walk-ins, crew speed; no AFK | LEAD | G-5 |
| G-6 | Reputation and council seat — **DONE (LEAD)** `shared/standing.ts`: 5 standings from the relation, wish pay +10 / +20 %, a 4th wish at Trusted, the council seat chooses a wish at Elder's friend | LEAD | G-4 |
| G-7 | Mentor mode (parent and child bench) — **DONE** on shifts (`shared/shop-work.ts`: a child beside a higher-ranked adult at a counter or in a workshop crew learns x2; real-craft bench bonus waits for an ITEMS craft hook; G-7b graduation record + toasts + family-book row done) | LEAD | G-5c |
| G-8 | Cart cargo and route weather; Hardcore bandits — **G-8a DONE (LEAD)** `shared/caravan.ts`: load + weather + mud slowdown of a hauler with a loaded hitched cart, cart panel line; **G-8b Courier calling DONE (LEAD)** `shared/courier.ts`: ladder from real pack/freight deliveries, titles, cart perk, Courier card + route time line; **G-8c Explorer DONE (LEAD)**: the first of the family to reach a village (+10 XP) or a map place (+3) earns courier XP, once per place per world; **road-quality data (WORLD) and Hardcore bandits (COMBAT) still open** | LEAD (a) + WORLD + COMBAT | v2 roads |
| G-9 | Family brand and Ledger screen — **Ledger G-9a DONE**; **brand G-9b DONE** (`shared/shop-brand.ts`: one family name + one of 8 colours, set by any member who owns a shop, shown on every family shop and in the Ledger; the family section adds up all members' shops; cosmetic, no price or coin effect) | LEAD | G-3 |

## 6. Owner questions (answered, see section 0)

Kept for the record:
1. May children own a stall at all (capped by the parent), or only the parent's shop?
2. Is a shop tier gated by village size (the Guild rule) or only by the owner's rank?
3. Do we want a visible **calling choice**, or keep I8's "anyone learns everything" and show only titles?
4. Rent: a fixed daily fee, or a share of sales to the village treasury?

## 7. Test and soak plan
Pure `shared/` module with vitest; the I2 ledger fuzzer gets shop commands (list, buy, claim, close); E12 soak gets a "shop owners" scenario (1000 sim hours × 5 seeds) so the shop can never mint coins or items. e2e at 956×440 for the stall screen.
