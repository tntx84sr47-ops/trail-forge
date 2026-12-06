# ITEMS I1 — materials and processing backbone (IQ2)

The authoritative ITEMS decision on the ChatGPT candidate catalog `chatgpt/item-world-blueprint`. The catalog is
`eb668e6`, `data/art-manifest/item-world-candidates.json`, with 537 candidate IDs. The contract is `b3145f9`,
`docs/art/ITEM-WORLD-IMPLEMENTATION.md`.

The catalog is a review backlog: it has IDs only, with no recipes or properties. This file records which candidates
become live items, which collapse into one, and which wait for a system that does not exist yet.

## Rules used
- **One item per function, not per look.** Wood species, metal colours and leather finishes are only distinct items
  when they play differently. Otherwise they become a property later (region, grade), never a separate stack.
- **Source and purpose.** Every live item has a source (a recipe or a gather) and a purpose (a recipe uses it, or it is
  worn). No filler.
- **Built on what the world gives today.** Raw inputs are wood, stone, fiber, meat, hide, scrap, bone, vegetables and
  hay. New raw resources (ores, wood species, wool, flax) need WORLD to place them in the world first.
- **No craft-and-sell loop.** Processing adds at most 25 % of value over its inputs (`tests/items-iq2-i1.test.ts`).
  Before this, an id missing from `economy.json` was worth 1 coin per unit.
- **Nothing old changes.** The 40 original items and 38 recipes stay as they are, and so do saves.

## Stage 1 — live now
| id | from | at | used by / role |
|---|---|---|---|
| thread | 2 fiber → 3 | hands | seams in all tier-2 gear |
| strap | 1 leather → 3 | workbench | waxed boots, canvas coat, canvas pack (later: tack, IQ3) |
| resin | 2 wood → 1 | campfire | waterproofing for waxed leather and canvas (later: caulk for boats) |
| waxed_leather | 1 leather + 1 resin | campfire | waxed boots, work gloves |
| canvas | 2 cloth + 1 resin | workbench | canvas coat, field hat, canvas pack (later: tent, cart canopy) |
| rivet | 1 ingot → 8 | furnace | canvas pack (later: cart and wagon parts, I4) |

Tier-2 gear made from these materials:

| gear | slot | trade-off against tier 1 |
|---|---|---|
| waxed_boots | feet | same speed as trail boots, warmer, durability 140 instead of 100 |
| canvas_coat | chest | warmest chest piece (7 instead of 4), but less armour than the hide vest (12 instead of 15) |
| field_hat | head | warmer than the cloth hat (3 instead of 2), same armour |
| work_gloves | hands | warmer and tougher than leather gloves, durability 130 |
| canvas_pack | bag | 6 slots instead of 4; needs the furnace chain for the rivets |

Armour stays on the tier-1 scale; COMBAT owns armour balance. All gear is graded and repairable like every crafted
piece. Craft poses: thread uses twist, strap uses carve, resin uses cook, waxed leather and canvas use scrape, rivets
use forge, and the gear uses sew.

## Stage 2 — tool upgrades (live)
| id | from | at | used by |
|---|---|---|---|
| iron_rod | 1 ingot → 2 | furnace | tool levels 3, 4, 5 |
| iron_sheet | 2 ingots → 1 | furnace | tool levels 4, 5 |

Axe, pick and sickle levels (speed ×1 → ×2.5, extra yield up to +60 %) are now reachable: the bag card of a gather tool shows
the next level's cost and an Upgrade button (`shared/tool-upgrade.ts`, ITEMS command hook). Before, no screen sent the
command, and the core counted materials over all rows but took them from the first row only, so split stacks gave a free
level. Now the take is all-or-nothing, and levels 3+ need a working workbench in reach.

| level | cost |
|---|---|
| 2 | 20 wood, 10 stone (unchanged) |
| 3 | 6 plank, 10 stone, 2 iron rod, 2 strap, 1 resin |
| 4 | 3 iron rod, 1 iron sheet, 8 rivet, 3 strap, 5 hide |
| 5 | 4 iron rod, 2 iron sheet, 16 rivet, 2 waxed leather, 2 resin |

## IQ3 stage 1 — horse tack (live)
| id | from | at | on the horse |
|---|---|---|---|
| pack_saddle | 4 plank + 4 strap + 2 canvas + 6 rivet + 1 iron rod | workbench (after the furnace) | saddlebag 12 stacks / 70 kg instead of 8 / 40 |
| horse_blanket | 4 cloth + 3 thread + 2 strap | workbench | hunger drains 35 % slower, stamina comes back 25 % faster |

Code: `shared/horse-tack.ts`, through the ITEMS command hook (`horseTackOn {item}`, `horseTackOff {slot}`). Tack goes on and
comes off only next to your own horse, on foot. The item moves between the bag and the horse, so nothing is created or
lost. The pack saddle only comes off when the saddlebag fits the plain limits again. Tack is saved with the horse
(`h.tack`) and restored on load. The bag card shows "Put on the horse" for a selected piece and lists what the horse wears,
each with a "Take off" button. Stage 2: tack is a graded, repairable instance like the riding saddle (`quality` in data/items.json: pack saddle 160,
blanket 120 condition at Standard). The exact bag row (grade, condition, uid, maker) goes on the horse and comes back.
The grade scales the bonus over a bare horse (Standard ×1 … Legendary ×1.22: a Legendary pack saddle gives 13 stacks /
77 kg). Tack wears by distance ridden: the pack saddle loses 1 point per 25 m, twice as fast under a full load; the
blanket loses 1 point per 40 m. Broken tack gives no bonus and is never deleted: take it off and repair it in the bag.
Stage-1 tack on a horse became a Standard instance at full condition. Prices: a Standard piece sells for no more than its
inputs (`tests/items-i7.test.ts`). Not yet: visible tack on the horse model (WORLD / ChatGPT).

## Candidate families — decisions
| family (count) | decision |
|---|---|
| wood (36: 6 species × log, beam, board, veneer, dowel, resin) | **resin is live.** board stays the existing `plank`. Species collapse into a region property, which needs WORLD trees per species. beam and dowel wait for the first recipe that needs them (I6 construction kits). veneer is rejected for now: it has no function. |
| metal (36: 6 metals × ore, ingot, sheet, rod, rivet, fitting) | **rivet is live** (iron, from the existing ingot). Copper, tin, bronze and silver wait for ore nodes from WORLD. Steel waits for a second furnace tier. sheet, rod and fitting arrive with the first tool or part that uses them (I2 tools, I4 carts). |
| textile (20: linen, hemp, wool, cotton × raw, thread, cloth, cord, canvas) | **thread and canvas are live** (from fiber). cord is the existing `rope`. The four fibres stay one fiber until farms or herds produce flax, hemp or wool (IQ3 / IQ4 with WORLD). |
| leather (16: soft, heavy, waxed, treated × hide, leather, strap, lining) | **waxed_leather and strap are live.** soft and heavy are the existing hide and leather. treated waits for a tannery (IQ4 production). lining waits for warm clothes with layers. |
| mining (18), parts (27), tack (24), cart (21), boat (12) | later packages: I2 tools, I3 horse tack (IQ3), I4 carts and boats (WORLD-led) |
| clothing, armor, equipment | tier-2 clothing has started here; armour goes to I5 with COMBAT |
| structure, home, workshop, furniture, farming, fishing, provisions, care, craft | I6 and I7 with WORLD; the items arrive together with the station or system that uses them |

## Next stages (proposals)
1. **Tools (I2, rest):** a field pick and a felling axe with real trade-offs (speed against durability against stamina);
   repair costs that use rivets and straps.
2. **With WORLD:** oak and pine trees and copper and tin ore nodes, so that wood species and bronze become real choices
   tied to regions.
3. **Tack (IQ3, rest):** bridle and harness (needed for carts with WORLD), tack wear and grades.
4. **Art:** request painted icons for the 11 new ids from ChatGPT. The current SVGs are simple placeholders in the
   house style.
