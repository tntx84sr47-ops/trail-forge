# CQ2b — grounded wildlife and nonmagical threats (REAL-1), inventory + reversible migration

Lane: COMBAT (claude5). Status: inventory done, the wild-spawn switch is merged **off by default**, and the rest is a proposal waiting on the Lead.
Source of the task: the owner's REAL-1 directive in `coord/QA.md`: *"COMBAT: fix existing aim/encounter reliability, ground wildlife and nonmagical threats; postpone new fantasy content; inventory legacy fantasy content and propose reversible migration with Lead. Do not remove current boss content."*

Rules this plan keeps:
- nothing is deleted;
- Family worlds are never broken by an update (CLAUDE.md);
- no new fantasy content;
- no firearms.

## 1. Inventory: wild creatures (data/mobs.json, 22 defs)

The class is in `shared/combat/grounded.ts` (`MOB_CLASS`). A test checks that every def is classified.

| id | kind | class | what it does now | grounded reading / note |
|---|---|---|---|---|
| mist_wisp | murk | **fantasy** | circles you and drains stamina; dissolves in light; ~70 % of night spawns and every nest spawn | none (magic mist) |
| shadow_leaper | murk | **fantasy** | leaps from the dark, flees light | none |
| light_eater | murk | **fantasy** | goes for campfires and lanterns | none |
| murk_slug | murk | **fantasy** | slow, slowing trail; lake zone at night | none |
| murk_guardian | murk | **fantasy** | field mini-boss (two lights for 10 s) | none |
| murk_swarm | murk | **fantasy** | blocks the view; smoke and light scatter it | close to a real midge or gnat cloud, but it is written as Murk |
| touched_wolf | touched | grounded | pack: one distracts, the others flank | real wolf behaviour; only the "touched" lore is Murk |
| touched_boar | touched | grounded | charges in a line; a tree stuns it | real |
| touched_raven | touched | grounded | steals items | real (corvids steal) |
| touched_raccoon | touched | grounded | opens chests at night; locks stop it | real |
| touched_pike | touched | grounded | water only; lunge strip | real; **look-alike of the eel**, see §4 |
| touched_gator | touched | grounded | shore; photo-first in Family | real (an invasive animal) |
| touched_eel | touched | grounded | water only; shock strip | an electric eel is real but tropical; **look-alike of the pike** |
| cave_bat | cave | grounded | wakes on running noise | real |
| ore_beetle | cave | grounded | pinch | real (a large beetle) |
| murk_mole | cave | grounded | digs under wooden foundations | a real mole; only the id carries the Murk name |
| harvestman_spider | cave | grounded | webs slow you; fire burns them | real harvestmen spin no webs: a naming nit for the art/story lane |
| artel_scout / thug / archer / arsonist / drover | crew | grounded | people: whistle, shield bash, bow volley (no gunpowder), resin barrels, lasso | grounded nonmagical threats; keep |

**Where fantasy creatures come from today** (all in COMBAT files):
1. `mobs.ts nightSpawn`: in every dark spot at night it rolls mist_wisp 70 %, shadow_leaper 20 %, murk_swarm 10 %.
2. `nests.ts`: an unburnt Murk nest sends a mist_wisp every 20 s at night.
3. `spawner.ts` zone tables (`data/mobs.json zones`): `lake_fauna` at night has murk_slug ×2. murk_mole also appears, but it is grounded.
4. `dungeons.ts`: flooded_shrine, the_sink and moon_glade rooms. Quest content, not wild spawns.
5. Bosses (§2), quests and the story.

## 2. Inventory: bosses (data/bosses.json, 15)

**Every boss stays.** This table only says which ones belong in a grounded REAL-1 slice.

| boss | chapter | class | why |
|---|---|---|---|
| boss_il | ch2 | grounded | "Il, the old catfish" (act1 dialog); boat and net stations |
| boss_breakwood | ch5 | grounded body, Murk cause | a boar "before his eyes turned violet"; the charge into a tree is real behaviour |
| boss_python_king | ch12 | grounded | an invasive python: fast in water, slow on land |
| boss_hermit_crab | ch13 | grounded (oversized) | offer a shell / fight |
| boss_captain_soot | ch14 | grounded (a person) | a chase on the walls with nets |
| boss_white_elk | ch10 | grounded body, "moon_call" flavour | calmed by stillness, never slain |
| boss_tinnik | ch3 | fantasy | a mud giant |
| boss_thorn_queen | ch6 | fantasy | spores and glow-mushrooms |
| boss_murk_guardian | ch4 | fantasy | Murk |
| boss_artel_golem | ch9 | fantasy | a rock golem with moonstone cores |
| boss_soot_murk | ch15 | fantasy context | a person lost in the Murk |
| boss_dark_deer | ch16 | fantasy | the moon finale |
| boss_squall | ch11 | fantasy | a storm bird with a storm ring |
| boss_mirror_keeper | ch6 | fantasy | a light puzzle |
| boss_lost_lights_turtle | ch8 | fantasy | the lost lights puzzle |

## 3. Reversible migration (proposal; step A is merged)

**A. Grounded wild spawns behind a world flag (merged, off).**
- `state.combat.grounded` makes the three wild sources (night spawner, nests, zone tables) swap each Murk creature for a grounded one. The swap table is `GROUNDED_SWAP`:
  - mist_wisp → raccoon (the common night visitor, a nuisance);
  - shadow_leaper → wolf (the real night predator);
  - murk_swarm → bat;
  - murk_slug and light_eater → raccoon (shore forager / goes for camp food);
  - the murk_guardian mob → nothing in the wild.
- Quests, dungeons, bosses and story spawns are untouched.
- Burning a nest still counts for its quest; a burnt nest simply sends no more raccoons.
- **Off** (the default; every existing world and save):
  - same ids, same RNG draws, same world hash. A test checks this.
- **On:**
  - 240 s of night in a dark spot spawns no fantasy creature. A test checks this.
- **Off again:**
  - the old spawns are back at the next timer;
  - the save keeps no trace of the flag.
- The flag is saved with the world (`saveDungeons` extras). The same commit also fixes R1: ranged practice and the shot counter were not saved, though RANGED-1 §2 said they were.

**B. Who turns it on (Lead decision; nothing is wired to the UI yet).** Options:
1. the REAL-1 preview world only (Lead's integration build);
2. a world option at creation ("Realistic wildlife"), default off for old worlds;
3. on for new worlds after the owner sees the preview.

COMBAT recommends option 1 now and option 2 after the owner's verdict. A family world is never switched silently.

**C. Story and quest parity (later, with the Lead and the story lane).** Quests that count Murk calms (`calm:mist_wisp` and similar), nests and the moon dungeons need a grounded reading before a grounded world can finish them:
- a nest becomes a "den";
- quest counters accept the swapped creature.

This touches quests.ts and data/story, which are outside COMBAT. Proposal only.

**D. Fantasy bosses in a grounded world.** They stay in the data and in legacy worlds. A grounded world can gate them behind the late chapters, which are not in REAL-1, so no boss is removed. No COMBAT change is planned until C is agreed.

## 4. Look-alikes to split (proposal)

| pair | the problem | proposal (behaviour only, no new creature) |
|---|---|---|
| touched_pike / touched_eel (**done, CQ2-c**: `tactics.ts` roles `ambush` / `skirt`; tests/cq2c-pike-eel.test.ts; the matrix no longer lists them) | both water-only, both strip attacks, the same calm 45 | **pike** = ambush from weed beds: still until you wade close, one fast lunge, then it flees to deep water. **eel** = night only, follows the shoreline, a short shock zone, never lunges. In REAL-1 water the eel is optional (tropical) |
| boss_murk_guardian / murk_swarm | the same "light scatters it" answer | in grounded worlds both are already absent (step A). In legacy worlds: the guardian needs *crossing* lights (two angles), while the swarm answers smoke |
| boss_dark_deer / boss_white_elk (**done, CQ2-d**: tests/cq2d-white-elk.test.ts; the matrix no longer lists them) | the same attacks (antler_sweep, hoof_wave, moon_call) | the elk becomes a grounded calm encounter (stillness and crouching, no moon); the deer keeps the moon pools. Rename the elk's attack ids `bugle` / `stamp` with art and audio |
| boss_captain_soot / boss_soot_murk (**done, CQ2-e**: tests/cq2e-captain-soot.test.ts; the matrix no longer lists them) | the same attack list | captain = nets and walls (grounded); soot_murk = the light rescue (fantasy, legacy only) |
| mirror_keeper / lost_lights_turtle | two "carry light" puzzles | legacy only; not in REAL-1 |

### CQ2-c as built (pike / eel)

- **Pike** (`role: ambush`): beyond 4 m it lies still and only creeps toward you at 0.4 × walk, facing you. Inside 4 m it closes and winds up its strip; the lunge is a real dash of up to 2.5 m that stops 0.6 m short of the target, never through you. Then it swims off for 3 s (no second strike) and goes home. In 20 s of a player standing by: one wind-up, where it used to wind up 6–8.
- **Eel** (`role: skirt`): slides beside you at 2.6 m for 2.5 s, then winds up a **circle** shock: radius 2 m, thrown within 1.2 m, so the eel is inside its own zone. It never dashes. Three wind-ups in 20 s.
- Family and Classic: the same moves cost stamina only; Family loses no health (tested).
- Dungeons that use them (flooded_shrine, mangrove_maze, sunken_galleon) keep their room lists. Only the behaviour changed.
- e2e `tests/e2e/cq2c-pike-eel.spec.ts`. Shots `docs/shots/cq2c-pike-956x440.png` (the strip decal at the hero's feet) and `cq2c-eel-956x440.png` (the shock ring around the hero). In both shots the creature itself is hidden behind the hero, and the spot is a meadow, not water.

### CQ2-d as built (White Elk)

- **Attacks**: antler_sweep (cone, phase 1), **bugle** (the rut call, a circle where you stood, phase 1), **stamp** (hooves along a line, phase 2).
  - The bugle is a light warning: 12 fatigue / 8 health, where moon_call was 28 / 24. A standing player now meets it in the first 20 s.
  - No moon attack. The Dark Deer keeps antler_sweep / hoof_wave / moon_call and its moon pools.
- **Stillness** (as before): every member crouching within 7 m calms it 8/s.
- **New:**
  - when every member in the arena is crouching, it hesitates and walks at 0.4 × its pace;
  - a member sprinting within 10 m startles it (a `startle` boss event), and there is no stillness calm for 3 s.
- It always ends calmed, in Hardcore too. Family loses no health (tested).
- **Saves:** an old save caught mid-telegraph with `moon_call` / `hoof_wave` drops the unknown attack and walks on (`!cur → approach` in bosses.ts).
- **Client / art (ChatGPT lane, `coord/inbox-chatgpt.md`):**
  - `client/src/mobs/boss-recipes.ts` and `data/art-manifest/bosses.json` still list the old elk ids. The boss view falls back to attack style 0 for unknown ids.
  - tests/b1-bosses.test.ts maps the renamed ids until the art carries them.
- e2e `tests/e2e/cq2d-white-elk.spec.ts` (Family, real Crouch tap: +26 calm in 3 s).
  - Shot `docs/shots/cq2d-white-elk-bugle-956x440.png`: the bugle ring around the hero. The elk itself is mostly behind a tree; only its pale legs show.

### CQ2-e as built (Captain Soot)

- Attacks: sabre_sweep (cone, phase 1), step_lunge (strip, phase 2), and **net_cast** in place of `command`.
  - net_cast is a weighted net thrown up to 7 m: a circle where you stand, from phase 1.
  - It is light: 14 fatigue / 6 health, where command was 28 / 24. It tangles more than it hurts.
- The wall posts and the three-net-catches finish are unchanged.
- A standing player now sees the sabre and the net within 20 s (Family and Hardcore).
- Soot in the Murk is unchanged: the light rescue, and it keeps `command`.
- Old saves caught mid-telegraph with `command` drop it and walk on.
- **CQ2-e2:** the net tangles. Where it lands, a net patch lies 2.5 s and halves walking speed. This is the same patch rule as spider webs and slug slime (`tactics.ts addPatch/tickPatches`). It applies in every mode; in Family it only slows, never harms. The client draws it hemp-brown (`field-render.ts`). Tests: tests/cq2e-captain-soot.test.ts (Family and Hardcore). e2e: the patch appears after a real net throw. The Rust Crew drover's lasso loop leaves the same rope patch at your feet for 1.5 s. Standing in one, the banner says `Tangled in a net — wade out to the side` / `Запутался в сети — выбирайся в сторону` (client `behaviour-cues.ts frame`). Shot `docs/shots/cq2e2-tangle-cue-956x440.png`.
- Art ids: FYI to ChatGPT in `coord/inbox-chatgpt.md`; tests/b1-bosses.test.ts maps `command → net_cast` for the captain.
- e2e `tests/e2e/cq2e-captain-soot.spec.ts`. Shot `docs/shots/cq2e-captain-net-956x440.png`: the captain (red coat, hat) behind the hero and the net ring around the hero.

After CQ2-c/d/e the matrix lists only two look-alike pairs. Both are legacy fantasy content, left as they are while new fantasy content is postponed (REAL-1): murk_guardian / murk_swarm and mirror_keeper / lost_lights_turtle.

## 5. Grounded threats in REAL-1 (no new content, existing defs)

- Day (**done, CQ2-f**: `shared/combat/temperament.ts`, tests/cq2f-temperament.test.ts, e2e cq2f-boar-watches):
  - wolves shadow a group (two or more real players within 10 m) at 10 m in daylight: they circle and watch, and never close in. A lone player, dusk (0.70–0.78) or night: they hunt as before. Jacqueline does not make a group: she is at a lone player's side by default and fights alongside in Hardcore, so counting her would make daytime wolves harmless for everyone;
  - an unhit boar in daylight stands its ground and watches until you come within 7 m. At night, or once it has been hit, it charges as before (the tree stun stays);
  - any creature that has been hit (calm or damage) is provoked and drops the daylight restraint;
  - a raven steals from an open bag.
- Night:
  - a raccoon raids an unlocked chest;
  - wolves wait at the edge of the fire light (`prowl.ts` already does this for the Murk kinds; done in CQ2b-2: in a grounded world the night swaps raccoon / wolf / bat prowl like the Murk they replace, Hardcore only, never into fire light).
- People:
  - the artel crew on the coast: scouts, archers and arsonists against walls. They are nonmagical, and Family uses the existing calm/"sleepy" path.
- Family and Classic stay non-violent (calm / capture / defeat). Killing only in Hardcore.

## 6. Open questions for the Lead (also in coord/inbox-claude.md)

1. Which build or world gets `grounded` first, and who flips it (§3 B)?
2. The release pause: `pages.yml` deploys on every push to main. My RANGED-1 merges (#271, #277, #279, #284, #287) each triggered a public Pages deploy after the pause was written. What is the pause mechanism, and what is the current public SHA?
3. May COMBAT add a grounded reading of the Murk quest counters (§3 C), or does that wait for the story lane?

## CQ2-g locomotion: bodies apart, out of trunks (as built, 2026-12-07)
- Probe before: 4 wolves chased a walking player for 30 s. In Family, 6.5 % of wolf-pair samples were closer than 0.6 m,
  down to 0.01 m (two wolves drawn inside each other); in Hardcore, 2.8 %. Wolves also stood inside tree trunks.
- `shared/combat/separation.ts`: one pass at the end of `tickMobs`, the separation rule from steering libraries
  (Yuka `SeparationBehavior`: read, not adopted, because our mobs are not Yuka vehicles):
  - Two ground creatures closer than the sum of their body radii (wolf 0.45, boar 0.5, person 0.38 …) are pushed apart.
  - A creature that is winding up, striking or asleep stays planted when the other can yield. Telegraphed areas are
    anchored at `m.aim`, so they never move.
  - Any creature inside a standing trunk is pushed out.
  - Pushes are capped at 8 m/s (0.4 m per tick). That is at least the fastest ground run, so two runners converging on
    one spot cannot out-walk the push, and nothing teleports.
  - Flyers and swimmers are exempt (wisp, raven, bat, swarm, pike, eel).
- After: 0 pairs closer than 0.6 m, minimum 0.77–0.82 m, 0 samples in trunks, in both modes. Deterministic.
  The encounter matrix moved by two timings only, and every fingerprint holds.
- Shots: `docs/shots/cq2g-separation-before-956x440.png` (main: two wolves merged left of the player) and
  `…-after-…` (separate bodies). The two runs of the same e2e are not frame-identical.
