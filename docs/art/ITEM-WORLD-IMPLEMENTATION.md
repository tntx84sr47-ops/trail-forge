# ITEM-WORLD — owner content expansion package
Base: 5ecbfef8eb64e4ecaca47f224a60cf71fc67c1c0.
Files: data/art-manifest/item-world-candidates.json and this document.
Hooks: none until ITEMS/Lead approve the authoritative schema.
Tests: 537 unique candidate IDs checked during generation; runtime tests not run.

## Contract
Candidates are a review backlog, not live items or valid recipes. Preserve existing 40 item IDs, 38 recipes, save compatibility, existing grades 0–4 and sidegrades. Do not count cosmetics/grades as distinct functional items. Collapse overlapping archetypes. Each approved item must have RU/EN names, role, source, weight, stack, price policy, unlock, station, duration, inputs, output, durability/repair where applicable, icon and visual/animation references. Every component must have a purpose, every recipe must be reachable without circular dependencies; conservation and anti-arbitrage tests. No artificial requirements for every player to master every craft. No hard level cap; progress via mastery, property, trade and efficiency with diminishing combat gains. Family safety and established world canon remain intact.

## Delivery packages (large independent modules, not microtasks)
I1 ITEMS: material/processing backbone; wood, metal, textiles, leather; resource distribution with WORLD; replace generic recipes gradually, preserve legacy inputs/saves. First 60–90 meaningful new entries.
I2 ITEMS + ChatGPT: tools and workshops; distinct precision, productivity, stamina and durability tradeoffs; repair, quality, animation and visible equipment; 50–80 entries.
I3 ITEMS + WORLD: horse tack, feed, care, stables, cargo; model slots and authoritative effects; 30–40 entries.
I4 WORLD + ITEMS + Grok: cart and boat components, assembly, cargo limits, hitch/unhitch, ownership, repair, movement, trade and persistence; 40–60 entries. Start with handcart, work wagon and river boat. Expand only when complete.
I5 ITEMS + COMBAT: fictional combat and protective gear archetypes, role diversity, Family/Hardcore rules, balance and animation. No firearm/powder expansion; no real-world manufacturing instructions.
I6 WORLD + ChatGPT: furniture, construction kits, workshops and production station upgrades; placement, material/visual identity, capacity, fuel and worker requirements.
I7 ITEMS + WORLD: provisions, regional trade demand, food processing and NPC logistics; worker contracts, input/output buffers, pause/recovery and upkeep; no free duplication.
I8 Grok: searchable craft book, filters by profession/station/available resources, recipe dependency display, queue, comparison, touch and localization; integrate with GX5 after stable release.

## Integration / acceptance
ITEMS is authoritative for runtime catalog and economy. WORLD owns resource placement, transport movement and estates; COMBAT owns balance; Lead owns core and release; ChatGPT supplies art briefs and candidate assets; Grok owns approved UI. Each package: actual complete gameplay loop, unit tests + root/client typecheck, migration tests, 956x440 screenshots and real touch, green CI/deploy. No new main push while release recovery pending; work on branches. First milestone 200–300 validated live entries, then 800–1200, then expand toward 3000–5000 only if functional roles and budget justify it. All quantities are proposals, not commitments. 

Suggestions: approve I1 first; build a recipe graph validator and art manifest from canonical IDs. Preserve regional economic specialization and avoid mandatory repetitive grinding.
