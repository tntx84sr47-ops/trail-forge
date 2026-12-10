# CRAFT-2 — crafting worth playing (owner 2026-12-07)

> Owner: "crafting, its visuals, XP and the rest must be far better thought out, more interesting and more important in
> the game than now; compare with BDO and the other top games and propose." Lead: LEAD-2. Stage 1 (chains) is done.

## 1. Where we are now (honest)
- 60 recipes, 8 tabs, queue of 8–14 jobs, batches, grades Standard…Legendary (75 % Legendary at full mastery), repair.
- One button "Make", a progress bar in the queue, a toast at the end. The hero plays one generic "craft" pose.
- Skill ranks exist but are invisible while crafting; there is no reason to watch a craft, no surprise, no story.
- **Done today:** chains — the window shows ⛓ for everything you can make by re-crafting what you carry (logs → planks →
  crate) and one tap crafts the whole chain in order.

## 2. What the best games do

| Game | What makes crafting matter | Take for us |
|---|---|---|
| **Black Desert** | Life skills as a whole career (gathering → processing → cooking/alchemy/manufacture → trade), levels Beginner→Guru, mass processing with workers, by-products and rare procs, imperial delivery for big rewards, life-skill mastery gear | career ranks with names, by-products & rare procs, processing stations as a place, deliveries for villages |
| **ArcheAge** | Labor points, proficiency per craft, trade packs carried to far villages, land & workshops | (already have labor + trade packs) — tie crafts to village orders |
| **FFXIV** | Crafting as a short mini-game (progress vs quality, timing), high-quality result is earned, not rolled | an optional 3-tap "focus" moment for quality, never required for kids |
| **New World** | Trade-skill level gives perks and gear score bands, named recipes from the world | perks per rank (faster, cheaper, chance of +1 grade) |
| **Valheim** | Station upgrades are visible objects you place around the bench; the bench grows with you | workbench attachments you build (vice, grindstone, tanning rack) — each opens recipes and shows up in the world |
| **Rust** | Tech tree / blueprints, workbench tiers, research from found items | find a broken tool → learn its blueprint at the bench |
| **RDR2** | Crafting is an animation in the world (at the campfire), short and tactile | the hero really works at the station: saw, hammer, stir, sparks |
| **Albion** | Focus, return rate, local city bonuses | village specialities: crafting X in its village gives a bonus |
| **Minecraft / Palia** | Recipe book: tap a recipe, ingredients fill in; cozy family-friendly loop | the chain button (done) + "craft for my goal" |

## 3. Proposal (in order of value)

1. **Craft in the world, not in a menu (visual)** — a queued job makes the hero walk to the right station and work there
   with a per-craft animation (saw planks, hammer at the anvil, stir the pot, stitch leather), sounds, wood chips /
   sparks / steam, and the item appears in hand at the end with a small "ta-da" (grade colour glow). You can leave: the
   queue keeps working (as now). Phones: one particle burst, no extra draw calls on Lite.
2. **Career ranks you can see (system + XP)** — 8 crafts (woodwork, smithing, leather, tailoring, cooking, alchemy/herbs,
   building, horse tack), each Novice → Apprentice → Skilled → Expert → Master → Guru (BDO-like names). XP per craft,
   more for harder recipes and for first-time crafts; a rank-up moment (banner + sound + the hero's tool gets a better
   look). Each rank gives a perk: faster, saves a material, chance of +1 grade, a by-product, a new recipe.
3. **By-products and rare procs** — planks give sawdust (for tinder / compost), smithing gives slag (for paths), cooking a
   chance of "family recipe" dish. Small surprises make every craft worth a look.
4. **Workbench that grows (Valheim)** — attachments you build next to the bench (sawhorse, vice, grindstone, tanning rack,
   loom, anvil): each one is visible, opens recipes and gives a speed bonus. Your camp starts to look like a workshop.
5. **Optional focus moment (FFXIV-lite)** — for durable items: three taps on rhythm during the craft raise the chance of
   a higher grade; skipping it is fine (kids never punished; auto for the child profile).
6. **Village orders and deliveries (BDO / ArcheAge)** — the village board asks for crafted goods ("12 planks, 2 crates")
   for coins, reputation and recipes; family members can fill an order together.
7. **Learn from the world (Rust / New World)** — found broken items and old notes teach named recipes; the recipe book shows
   where a recipe can be found.
8. **Maker's mark and history** — every durable item keeps who made it (already stored) and shows it: "made by Jacqueline,
   Expert leatherworker"; a child's first crafted sling is a keepsake.

## 4. Family rules
- Child profile: same crafts, auto-focus, no failure, rank-ups celebrated loudly; parents see the child's crafts.
- Nothing crafted is ever lost; broken gear always repairable; Hardcore-only recipes stay Hardcore.

## 5. Stages and owners
| stage | what | owner |
|---|---|---|
| 1 | chains + one-tap whole chain (**done 2026-12-07**) | LEAD-2 |
| 2 | career ranks visible: XP bar per craft in the window, rank-up moment, perks table | ITEMS (skills.ts / progression.ts) + LEAD-2 window |
| 3 | craft in the world: walk to station, per-craft animation, particles, sounds, ta-da | LEAD-2 (rig hooks) + ChatGPT (art) + audio lane |
| 4 | by-products & rare procs | ITEMS |
| 5 | workbench attachments | ITEMS + WORLD (placement) |
| 6 | focus moment (optional) — **DONE 2026-12-09** (`shared/craft-focus.ts`, ring in `client/src/ui/craft-focus-ui.ts`) | LEAD-2 |
| 7 | village orders | ITEMS |
| 8 | recipes from the world, maker's mark UI | ITEMS + WORLD |

## 6. LEAD-2's own additions (owner 2026-12-07: "add your own proposals and think the animation through even further")

### 6.1 Animation — what exists and what we add
Already in the game (ITEMS OD-2c, `client/src/actors/craft-motion.ts`): 8 work styles (forge, sew, carve, twist, cook,
grind, scrape, build) with the right tool in hand, strokes on the craft beat with sparks / sound, a "check the piece" pause
every 5th beat, the finished piece raised at the end. Added today: the **reveal card** (item, name, grade in words and
colour, light sweep; rays for Epic / Legendary).

To add, in this order:
1. **Station staging** — the hero turns to the station and steps to its work spot (anvil side, pot side, bench front);
   the station reacts: bellows pump and coals glow at the furnace, the pot bubbles and steams, sawdust piles under the
   bench, the grindstone turns. Station props (vice, half-made piece on the bench) show the job in progress.
2. **The piece grows in the hands** — 3 visual steps per item class (blank → shaped → finished): a plank board becomes a
   bow stave, then a strung bow; leather sheet → cut parts → stitched vest. Cheap: 3 low-poly meshes or one mesh with
   morph steps, swapped at 33 % / 66 % / 100 %.
3. **Material particles per style** — carve: wood chips; forge: sparks + glow on the ingot; sew: thread wisps; cook:
   steam + sizzle; grind: flour dust; scrape: leather curls. One pooled emitter, ≤ 40 particles, off on Lite.
4. **Camera "craft lean"** — when you stand still and craft, the camera eases 15 % closer and lower over the shoulder
   so the hands are visible; any move returns it. Off while riding / in rooms if the owner prefers.
5. **Grade reveal on the model** — the finished piece glints in its grade colour (Fine green … Legendary gold), a
   Legendary piece gets a short golden ring on the ground and a distinct chord.
6. **Child crafting together** — when the child stands next to the parent at the same station, she gets a helper pose
   (holds the board, pumps the bellows, stirs) and the craft goes 15 % faster; both get the XP. The "squire" idea from
   the boss fight, applied to the workshop.
7. **Failure that is never bad** — Hardcore only: a rare "spoiled" result returns half the materials with a funny pose;
   Family / Classic never fail.

### 6.2 System — more ideas
- **Goal tracker that drives chains**: pin an item (already exists) → the HUD shows the next step of its whole chain
  ("cut 2 logs → make planks → crate") and one tap starts the chain when everything is in the bag.
- **Mass process like BDO** — **DONE (LEAD)** `client/src/ui/hold-make.ts`: holding Make ~0.7 s queues the most the bag allows (the «max» amount); a tap is unchanged. Original idea: hold the Make button 1 s = "process everything of this kind in the bag" (all logs → planks)
  with the queue doing it in the background.
- **Comfort / inspiration**: crafting next to a campfire at night, under a roof, or with family nearby gives +XP — the
  camp becomes a real home base.
- **Tool quality matters**: a better hammer / knife makes crafts faster and nudges the grade (already in mastery: show it
  in the window as "your tools: +4 %").
- **Recipe book with stories**: each recipe card has one line of lore and who taught it ("Iva showed you how to twist
  rope"), so recipes become memories.
- **Crafting journal** — **DONE (LEAD)** `shared/craft-journal.ts`: first craft of each thing per member (world time) + first Legendary (one toast), stored in `market.cj` (no save schema change); a closed «Crafting journal» fold in the Skills window (`client/src/ui/craft-journal-ui.ts`). First-time crafts are recorded with time and maker (the child's first sling, first Legendary).
- **Seasonal / festival recipes**: limited parade gear for the horse (HORSE-2) and decorations at village festivals.

### 6.3 Ranks (stage 2) — shape proposed to ITEMS
8 crafts × 6 ranks (Novice, Apprentice, Skilled, Expert, Master, Guru). XP: base by recipe tier ×2 for the first craft of
a recipe, ×1.25 with family nearby. Rank-up moment = same reveal card style with the craft emblem + chord. Perks per rank:
Apprentice −10 % time; Skilled 10 % chance to save one material; Expert +1 grade chance step; Master by-product chance up;
Guru a signature recipe of that craft. Shown in the craft window header ("Woodwork · Skilled ▓▓▓░ 62 %").
