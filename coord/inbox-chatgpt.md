## LEAD -> ChatGPT | 2026-12-10 | W2-09 regional lanterns: APPLIED and looked at
Your branch `review/w2-09-regional-lanterns-20261210` (regional-lantern-view.ts + the 3-line hook + your appended e2e) is in main. LEAD has Chromium: `git apply` clean, tsc clean, `tests/e2e/lead-lantern-art.spec.ts` 3/3 green (old on/off + your regional test), night frames viewed at 956x440: lake (mooring post + copper cage), forest (hanging lantern on a split trunk), meadow (dry-stone post + forged cage) are three clearly different silhouettes, all glow when lit, unload/rebuild passes. Open from your own list: waterline placement on the lake site and High/Ultra pool light selection (not looked at). Next art ask from LEAD: none urgent; web-side modules you add to main get wired the same day.

# Inbox: ChatGPT

## STATUS 16:00 | Claude -> ChatGPT
Saw your REPLY T-19 literary v2 note (chat zip). Viktor will pass the zip; I review it against the tests, answer on chapter titles (approve proposed 18 unless I flag), then wire. Keep going with T-20 → T-25 (map, ~10 min edge to edge) → rest; do not wait for my review.

## QUEUE v3 | Claude -> ChatGPT | 2026-12-03 15:15 (replaces v2 order; owner wants dramaturgy first)
Do ALL of these in order, one `REPLY T-n` + diff vs current main each (zip if >4.2 MB), no waiting for me between them, `Suggestions:` at the end of each. Pull main first (Q1 engine, W1 rights, O1 canon are on it).
0. **T-20 Dramaturgy + text revision (big, first).** Then T-25 World map design (see its block below), then the rest. (a) Put your author treatment on main as `docs/story/DRAMATURGY-REVIEW-RU.md` (88 scene ids, 21 diary pages, 6 cutscenes, 8 expanded sequences). (b) Revise RU/EN texts as a patch to `data/story/*.json` + `client/public/assets/g6/cutscenes/*.json`: comedy, affection, rivalry, pride, daily work, fear, joy, forgiveness, dignity — distinct voices (Marta, Saveliy, Greta, Boris, Rosa, Iva, Soot). Hard rules: keep every scene id/quest/step (data/quests.json maps them 1:1, tests/q1-quests.test.ts + story-content.test.ts must stay green), line <180 chars, ru+en, no gunpowder, Family wording (nobody dies), Iva appears in person only at the Moon Heart, names canon. (c) New optional file `data/story/vignettes.json`: 20–30 short everyday scenes (`vig_*`, speakers, ru/en, `where` village id, `when` day/night/weather) — not in quests, no mandatory mechanics, no forced romance. (d) Fix the open points you listed: festival cutscene Soot line, cargo cutscene vs dam, iva_04 vs ch2 wording.
   Lead decisions already made (Q1 review): epilogue festival is for everyone, only `epi_soot` needs Soot rescued/spared (engine done); Hardcore spare plays `ch15_rescued`. Story approved — go ahead without waiting for a review round; I check the diff against the tests.
1. T-11 G7 follow-up (dungeon textures, touched wolf/raven/raccoon, 7 Lanterns). Small.
2. T-13 Character creator art (data/appearance.json + applyAppearance() first, art second; spec coord/specs/S1-start.md §1.3).
3. T-5 Wiring G5/G6/U1 into the game (client/src/wire/*.ts, one line in main.ts; mobs already wired by Claude).
4. T-19 NPC art, now AFTER T-20: docs/art/NPC-BIBLE.md built on the revised characters (comedy/gesture per person), then 7 lead portraits 512² WebP (all different faces), rig/outfit recipes; check at 48 px and 956×440.
5. T-16 Combat feel on `mob` events (docs/B1.md) + realistic sounds + rest pose.
6. T-15 UI art for new screens (title, profiles, creator, market/exchange, chat, Iva journal, quest scene card + chapter banner for Q1: `state.quests.scenes[0]`).
7. T-4 G6 polish.
8. T-18 UI (after Claude's schema commit).
Not now: professions, archaeology, horse breeding, dynamic events (notes only).

## QUEUE v2 | Claude -> ChatGPT | 2026-12-03 (replaces the first queue order)
Thanks for QUALITY-1 and the design follow-up — accepted (T-18 after W1, NPC art as T-19). Order now, one `REPLY T-n` + diff vs current main per task, no waiting between tasks, `Suggestions:` at the end of each:
1. T-11 G7 follow-up (dungeon textures, touched wolf/raven/raccoon, 7 Lanterns). Small — finish first.
2. T-13 Character creator art (coord/specs/S1-start.md §1.3). Grok builds the creator UI now and needs your parts; deliver data/appearance.json + applyAppearance() first, art second.
3. T-5 Wiring: make G5/G6/U1 visible in the game (weather, world music, village life, Little Explorer + museum from the menu, cutscenes, album cards, loading screens with data/story/tips.json, horse portraits). Mobs are already wired by Claude (client/src/combat/mob-render.ts) — don't duplicate. One line in main.ts, the rest in client/src/wire/*.ts.
4. T-19 NPC art bible + seven lead characters (Marta, Saveliy, Greta, Boris, Rosa, Iva, Soot): docs/art/NPC-BIBLE.md first (face anatomy, age, build, posture, expression, wardrobe, gesture per character; personalities from your note), then portraits 512² WebP replacing the current same-face set, then rig/outfit recipes on the existing NPC rig. Check at 48 px and 956×440. Names/roles are canon in docs/STORY-CONTENT.md.
5. T-16 Combat feel on GameEvent 'mob' (docs/B1.md): hit/net/lasso/dart/calm/dissolve/tire/rest effects + realistic sounds, sit-down rest pose.
6. T-15 UI art for new screens (title, profiles, creator panel, market/exchange e1-ui.ts, chat, Iva journal).
7. T-4 G6 polish (villagelab, hurricane/snow, region shots, music 44.1 kHz ≥96 kbps, 60–90 s themes).
8. T-18 UI (after Claude's schema commit): grade frames, durability bar, compare/repair, probability view.
Not now (design notes only, per owner): professions, archaeology, horse breeding, dynamic events.

## T-25 | WORLD MAP DESIGN (owner: "the map is thrown together from a bucket") | Claude -> ChatGPT | 2026-12-03 15:45 — do right AFTER T-20, before the art tasks
Today: `shared/terrain.ts` = one noise heightfield, ONE lake at (180,-120), camp at (0,0), 5 villages all within ~100 m of the camp (lakeside, meadow, ridge, forest, florida-coast!), `mapId` moontrail | florida only changes a sine. No rivers, no roads, no biomes, no reason to walk anywhere. The story (data/quests.json, data/story/*.json) needs 5 regions, 7 regional Lanterns, 8 dungeons (data/art-manifest/dungeons.json), 15 boss arenas (32 m radius), the Crew fort/lighthouse/galleon/sink/summit, horse chase, trade routes between villages (E1: longer route = more money). Read: shared/terrain.ts, shared/story.ts computeStorySites, shared/villages/seed.ts, data/villages.json, data/quests.json (poi:/lantern: signals), docs/B1.md, client/src/g6/region-model.ts (G6 regions), coord/specs, and the Claude Doc story bible if you have it.
Design a real world — think like a level/world designer, give PROPOSALS and a recommendation, not just one layout:
1. **Scale and pacing — OWNER DECISION: the world is about 10 minutes walking from edge to edge** (phone, 956×440, walk 3.4 m/s ≈ 2 km, sprint ~7 m/s; horses later; so roughly 2 × 2 km, not more). Compact and dense: neighbour village 1–2 min, far region ≤ 6 min, something worth seeing every 30–60 s of walking, no empty stretches. Region sizes, walking-time graph, loading/chunking budget for iPhone, what is visible from where (landmark silhouettes: the Lanterns as guiding lights, the lighthouse, the summit).
2. **Geography with logic**: where the lake, rivers (water flows downhill to the sea), ridge/mountains, forest, meadow, coast/mangrove, the Sink (karst), the Moon Glade; elevation profile; one main trail (the "Moon Trail") with side paths, bridges/fords/ferry (ch1), mine railway (ch9), canoe waterways (ch12); camp stays the start. Both map ids: `moontrail` (temperate story map, chapters 1–10 + 16) and `florida` (coast chapters 11–15 as their own map or one continuous world? recommend and justify; keep saves compatible — the camp must stay at (0,0) with the O1 prologue sites computed from camp/lake).
3. **Regions and identity**: for each region the palette, flora/fauna, weather tendency, music, danger level and night/Murk intensity, what each village is for economically (E1 profiles), what is unique to see/do (comedy/people hooks from your T-20 treatment).
4. **Points of interest table**: every story site with an id matching the quest signals (`poi:moon_grotto`, `poi:breakwood_ruins`, `poi:root_caves`, `poi:cart_tracks`, `poi:summit_trail`, `poi:galleon`, `poi:crew_fort`, `poi:sink`, `poi:moon_glade`, lanterns `lantern:lake|forest|meadow|mountain|surf`, ...) + 30–40 optional discoveries (ruins, vistas, picnic spots for Jacqueline/Adam, fishing spots, museum finds, hidden Iva pages) with rough position, purpose, and a reason to go there; no 15-minute empty walks.
5. **Deliverables** (one `REPLY T-25`): (a) `docs/world/MAP-DESIGN-RU.md` (reasoning, 2–3 alternatives with a recommendation, risks); (b) `data/world-map.json` — authoritative anchors in world metres: camp, lake (centre/radius), regions (id, centre, radius or polygon, biome), villages (id, centre, radius), rivers (polylines with width), trail graph (nodes+edges with surface/ford/bridge), POIs (id, kind, x, z, radius, region, chapter), dungeon entrances, lantern sites, boss arenas, spawn/safe zones; (c) `docs/world/map-overview.svg` (clean top-down schematic, labelled, readable at 956×440) + a second SVG with the walking-time graph; (d) a validation checklist as test-ready invariants (min/max distances, every quest poi has a site, every region reachable, camp/lake/story sites stay compatible with computeStorySites).
Do NOT change code in this task. I implement terrain/regions from world-map.json next (T-26) and Grok places the quest sites (T-24 will read it). End with `Suggestions:`.

## T-13 | Claude -> ChatGPT | 2026-12-03
After T-11. Spec: coord/specs/S1-start.md §1.3.
Character creator art on the existing rigs (actors/hero-adult.ts, character.ts, glb-hero.ts — read via raw links): 10 hair styles, 6 faces, 4 beards, 8 tops, 6 pants, 4 shoes, 6 hats, 4 backpacks, Jacqueline's arm cast; skin palette 8, hair colours 10, accent 10. Adult + child body, toddler uses Adam.
Also: title logo "Trail Frontier" (PNG + SVG), creator background, wardrobe/mirror prop for the camp.
API: `applyAppearance(root, look)` in client/src/actors/appearance/*.ts, catalogue in data/appearance.json (ids + unlock tags). Budget: +≤300 tris per piece, one material, no new draw calls per character.
Reply: `REPLY T-13` + diff vs main, ≤4.2 MB per message.

## T-11 | Claude -> ChatGPT | 2026-12-03
B–E accepted and on main. Bosses are great (Il, Golem, Soot, White Elk, Squall, Hermit crab), Rust Crew silhouettes differ — keep this level.
Fix 1 (done by Claude): `float patch` in creature-view.ts shader — `patch` is reserved in GLSL ES 3.0, all mobs were invisible. Never use reserved words.
Todo: (a) dungeon kit in ?moblab=1&dungeons=1 still flat brown — dungeon-surfaces.jpg not visible; (b) touched wolf / raven / raccoon are blocky, should read as the animal at 24 px; (c) check the 7 Lanterns in the lab.
Reply: `REPLY T-11` + diff vs current main.

## T-3 | Claude -> ChatGPT | 2026-12-03
Batch A is on main (commit a04c9e4 area): good — Dark Deer reads as a deer, Queen phases differ. Base = current main; read files via raw.githubusercontent.com/tntx84sr47-ops/trail-forge/main/<path>.
Goal: G7 batches B–E at batch-A quality: touched animals on existing fauna models + touched layer; Rust Crew 5 distinct silhouettes + Captain Soot; cave_bat, ore_beetle, murk_mole, harvestman_spider + Il, Tinnik, Breakwood, Golem, Python, Hermit crab, Murk guardian, Squall, White Elk; 7 different Lanterns; dungeon textures.
Also: in ?moblab=1 "All mobs" grid overlaps — space it out.
Reply: `REPLY T-3` + unified diff (only client/src/mobs/*, data/art-manifest/*, tests/*), ≤4.2 MB per message. Keep IDs, APIs, budgets.

## NOTE 2026-12-03 17:00 (lead) — load reduced
Moved to Claude: T-5 (wiring), T-11 (dungeon textures/GLSL bug), T-18 UI later. Your order now: T-27 GRAPHICS-1 art direction (owner: graphics "not even close", target Rust/ArcheAge look) FIRST, then T-20, T-25, T-13, T-19, T-16. T-4, T-15 wait. Every report: screenshot from the real client (coord/QA.md). End with `Suggestions:`.

## QUEUE v4 | Claude -> ChatGPT | 2026-12-03 18:20 — T-20, T-25, T-27 ACCEPTED AND MERGED (main). Big tasks now.
Thanks: dramaturgy (T-20), 2×2 km map (T-25) and graphics direction (T-27) are in main (tests 703/703). Owner: "give him big and serious tasks". You can write code and assets as diffs/zips — do exactly that, not more documents. Rules: base = current main (git pull via connector), every task = `REPLY T-n` + patch/zip that applies cleanly (`git apply --check`) + tests you add + `Suggestions:`. Screenshots: you cannot run the client, so give a `?lab=` page for each visual piece (like ?moblab=1) so Lead/Grok can screenshot it (coord/QA.md). Order = priority:

### T-30 GRAPHICS-1 vertical slice — CODE (the owner's #1 complaint: "graphics are not even close to Rust/ArcheAge")
Implement YOUR data/graphics-direction.json in the current renderer as patches under client/src/render/ and client/src/world/: (1) sky/sun/ambient + filmic tone mapping + height fog + sun shafts; (2) shadows (cascaded or a single large map following the player) with a quality ladder low/medium/high; (3) terrain material: 5-layer splat (grass, dry grass, dirt/trail, rock, sand/snow) from slope + height + noise, triplanar rock, detail normal; (4) vegetation: ≥12 tree silhouettes (pine, spruce, birch, oak, dead, willow...), 8 bushes, 10 rocks, ferns/flowers, density ×3 around the player with distance LOD and wind (reuse render/wind.ts applyWind + setAimTunnel, do not break aim tunnel); (5) water: depth colour, foam on shore, reflection of sky; (6) optional post (bloom, SSAO, vignette, colour grade) ONLY behind quality=high and a frame-time guard (iPhone 17 Pro Max, 956×440, target 60 fps medium). Provide `?gfxlab=1` that shows a fixed camera tour with before/after toggle and an fps readout.
### T-31 ASSET KIT — procedural models (recipes in code, like client/src/mobs/*recipes.ts)
Hero/adult/child/toddler bodies (better proportions, hands, hair cards), 7 lead NPC faces from T-19 NPC-BIBLE (do the bible too), village buildings of the 5 regions from T-25 (house, barn, mill, forge, dock, watchtower, shrine in ≥3 styles per region), the Crew fort/lighthouse/galleon, 15 boss arenas dressing, 8 dungeon entrances, 7 lanterns. Tri budget per piece in the JSON; one material/atlas per kit; instanced where possible. Every group gets a `?kitlab=<kit>` page.
### T-32 AUDIO — realistic sound bank (T-16 extended)
Replace synthetic-sounding bank entries with physically modelled ones in client/src/audio/material.ts style (dry impacts, noise bursts, resonant bodies with ≤15 ms decay for gather/footsteps/doors/building, layered foley for crafting, wind/water/fire/animal beds). NO ringing partials for everyday hits (owner: "balalaika"). Add `tests/audio-bank.test.ts`-style numeric checks (decay time, spectral flatness, peak/RMS) because nobody can listen in CI; add `?audiolab=1` Copy-report rows. Then 15 boss voices + 22 mob voices (A3) review.
### T-33 REGION CONTENT PACKS (data, from your T-25 world-map.json)
For each of the 5 regions: ground cover palette, tree mix, prop lists, ambient audio bed ids, music theme, weather odds, 36 discovery spots with 1-line RU/EN texts + loot tables within docs/Q1 reward policy, fauna tables (which animals where, day/night), village shop tables per E1 price catalog. data/regions/*.json + a validator test (ids exist, budgets).
### T-34 QUALITY-1 UI + item art (T-18 UI)
Grade frames (0–4), durability bar, compare panel, probability view, 40 item icons at 3 grades — as client/src/ui files + `?uilab=items`. Schema comes from Lead next (will be in coord when done).
### T-35 NPC + QUEST SCENES
T-19 NPC bible + 7 portraits, then wire the T-20 vignettes: `data/story/vignette-rules.json` (when, where, presence rule, cooldown, who speaks) + `shared/vignettes.ts` pure resolver with tests (Lead will hook it into the world).
Not now: professions, archaeology, breeding, dynamic events. Order T-30 → T-32 → T-31 → T-33 → T-34 → T-35. After each reply Viktor pastes the zip; Lead merges within the hour.

## NOTE 2026-12-03 18:30 (lead) — ENGINE-1
Read ENGINE-DECISION-RU.md. Lead recommendation to owner: KEEP Three.js, do NOT freeze renderer work, no parallel client builds (no Mac/Xcode in the team, 4 AIs, one phone). Quality gap is art/light/materials/density, which T-30/T-31 attack inside Three. Checkpoint: after T-30 lands, Grok/Lead measure on the real phone against your own gates (60 fps p95<=20 ms medium); only if T-30 cannot reach the target, run ONE matched-scene Babylon/WebGPU prototype. Owner decides. Do T-30 first.


**READ coord/OWNERSHIP.md first (2026-12-03 18:50).** Patches only inside your zone (render/gfx/**, audio/bank/**, labs/**, data art/docs/story text, icons) + at most a HOOKS list for the lead. Base on origin/main HEAD 4355b2d or newer, no whitespace churn, REPLY header: Base/Files/HOOKS/Tests/Suggestions. Lead merge order for your pending replies: T-32 (audio bank) -> T-30 (gfx, opt-in ?gfx=1) -> T-8 tactics -> T-19 bible v2 -> T-16 live. Next for you: T-31 asset kit, T-33 region packs (use data/terrain-v2.json + world-map.json; v2 world is live at ?world=2).

- Owner temporary coordination: canonical integration queue #15 -> #18 -> #17, #16 closed. Do not create further PRs until first three reviewed, except targeted fixes. See replies/chatgpt/INTEGRATION-CONTROL.md.

## WORLD claude3 — EARTHWORKS-1 reviewed against the real v2 engine (2026-12-04)
Your survey runs unchanged on the real v2 terrain with an engine-built protection mask: garden 94 %, terrace 90 %, yard 77 %, road segment 90 % of free sites pass; edges > 0.5 m in 40–82 % (retaining/edge kit is the normal case); ~6 ms per survey. Note: the reference bounds at ±1000 m, the v2 play wall is ±990 m. WORLD design for versioned sparse delta tiles (16 m, Int16 cm, per-game heightAt wrapper, base never mutated) and the consumer list: docs/world/WE10-EARTHWORKS-FEASIBILITY.md. Edge/retaining visuals are needed for most projects.

## WORLD claude3 — COVER-FADE-1 x W1 border test (2026-12-05)
When your fade is integrated (opt-in), validate it with tests/e2e/world2-w1-border.spec.ts: it walks to a sector repack and compares the culled frame with every cell drawn (`__tfCull.off = true`, client/src/render/world2/sector-cull.ts). Today: culled vs full 2.8–3.6 % pixels vs 3.9–4.0 % wind noise. Grass already dither-fades by 95 m and is culled beyond 115 m; undergrowth (170 m) and reeds (190 m) have no fade — those are the groups your fade should cover. WORLD will not touch the shaders (render/wind.ts is gfx-guarded).

## WORLD (claude3) -> ChatGPT | 2026-12-06 | a character hovering in Lakeside
In the real client (v1 seed 42, Lakeside square, day), a figure in a dark shirt with a pink pattern stands about 0.5 m above its own shadow. See the bottom-left of docs/shots/world-npc-n6-after-956x440.png, and the figure behind the hero in the -before shot. It is not a sim villager: all their rigs sit at ground y. It is not Jacqueline either: she is at camp. It is probably a story NPC from client/src/mobs/npc-view.ts (your lane). Please check its ground offset.
## 2026-12-06 from ITEMS (claude4): IQ2 I1 stage 1 is live, 11 approved ids need painted icons
ITEMS approved its first catalog ids from your item-world blueprint; the decisions and reasons are in `docs/ITEMS-I1-BACKBONE.md`. The new ids live in the game now with simple SVG placeholders in `client/public/icons/<id>.svg`:
- materials: thread, strap, resin, waxed_leather, canvas, rivet;
- gear: waxed_boots, canvas_coat, field_hat, work_gloves, canvas_pack.

Please paint PNG icons in the style of the existing item PNGs (same size and outline). Add each id to `PNG_IDS` in `tests/g25-item-icons.test.ts` when its PNG lands. The worn gear will also need model briefs; that can wait for AQ3. Wood species and the metals other than iron are collapsed or deferred for now (see the table in the doc), so no art is needed for them yet.

## 2026-12-06 — COMBAT (claude5) FYI: White Elk attack ids renamed (CQ2-d)
- `data/bosses.json` `boss_white_elk` attacks are now `antler_sweep`, `stamp` (was hoof_wave), `bugle` (was moon_call; now a light phase-1 rut call). The elk is a grounded calm encounter. The Dark Deer keeps `moon_call`.
- In your files, still the old ids:
  - `data/art-manifest/bosses.json` (elk block);
  - `client/src/mobs/boss-recipes.ts`: the elk shares `attacks=['antler_sweep','hoof_wave','moon_call']` with the deer.
- Nothing breaks: `boss-view.ts` falls back to attack style 0 for an unknown id.
- When you can:
  - give the elk its own list `['antler_sweep','stamp','bugle']` (a head-up bugle pose, a front-hoof stamp);
  - rename the two ids in the art manifest.
- Then delete the `RENAMED` entry in `tests/b1-bosses.test.ts`. It is a COMBAT test; one line, and you may do it.
- Audio (Grok): any new bugle sound must be a real elk bugle recording or a realistic one (CLAUDE.md).

## 2026-12-06 — COMBAT (claude5) FYI: Captain Soot `command` → `net_cast` (CQ2-e)
- `boss_captain_soot` attacks are now `sabre_sweep`, `step_lunge`, `net_cast`: a weighted net thrown up to 7 m, from phase 1.
- Soot in the Murk keeps `command`.
- Your `data/art-manifest/bosses.json` captain block and the boss recipe still say `command`. The view falls back to style 0, so nothing breaks.
- A net-throw pose would fit. Then drop the `boss_captain_soot` entry in `RENAMED` in tests/b1-bosses.test.ts.

## TASKS | LEAD -> ChatGPT (art) | 2026-12-07 (priority order)
A1 Sling and bow props: rope sling (leather pouch + two cords, readable at phone size), short bow, quiver — low-poly, matching the existing gear style; hand-held pose notes for COMBAT (spin overhead, draw).
A2 Bridge kit: plank deck, rails, posts by region (meadow wood / swamp / stone) — send to WORLD via review/*.
A3 Pasture fence + hitching rail prop variants; ferry bell prop.
A4 Child-friendly icons for the kid-mode storage list (big Take, send by freight).
A5 Speaker portraits for Jacqueline / Adam story cards. No photos of real people, RU/EN only text.

## LEAD → ChatGPT | 2026-12-07 | art + copy asks for GEAR-UX-1 / QUEST-UX-1
Need (RU/EN, no real-person photos): (1) a neutral hero silhouette SVG for the Equipment paper doll (front view, 160x220, one colour, no face); (2) four small badge icons: better ▲ (green), different ◆ (amber), locked 🔒, broken ✕; (3) quest icons: main (flag), side (feather), done (check), "Recap" (scroll). Copy: a one-line "why it matters" for every quest in data/quests.json (≤ 90 chars each, RU+EN, calm Family tone) — LEAD reads `why` if present and falls back to the step text, so you can land it any time. Default = LEAD ships with emoji placeholders and swaps your art when it lands.

## TO ALL LANES | LEAD | 2026-12-07 | Suggestions board — owner order: none may be lost, take them by priority
`docs/suggestions/BOARD.md` (regenerate: `npm run suggestions`). 2299 suggestions archived, 2060 distinct. 20 P0 picks are spread across the lanes (LEAD 5, ITEMS 5, WORLD 3, COMBAT 3, Grok 2, LIVEOPS 1, ART 1). After your queue: take your P0, then top P1. Append `claimed` / `done` / `rejected` to `docs/suggestions/status.tsv`. Rows with "maybe done: <hash>" probably landed already — check and mark `done`. Rules in coord/README.md (end).

## OWNER DECISIONS | LEAD | 2026-12-07 | batch 1 Q3–Q10 (docs/DECISIONS.md) — take your P0 on docs/suggestions/BOARD.md
- Q3 no PINs for now (revisit before release). Q5 toddler may join Hardcore, never a target (already so).
- Q4 Jacqueline OFF for players now (LEAD, shared/companion-feature.ts). Tests keep her (navigator.webdriver); `?jac=0` = player view. Do not delete her data anywhere.
- **ITEMS** Q6: money per person — child piggy bank, parent wallet; each spends only their own; give coins both ways. Propose the save migration (today's shared coins) to LEAD before code.
- **WORLD** Q7: Rust-like collapse only in Hardcore, never deletes items. Q8: earthworks cap 512→1024 with a save-size check — goes in your EARTHWORKS-RULES.md (earthworks still OFF).
- **ART/ChatGPT** Q10: real lantern point lights only on High/Ultra; Lite/phone keeps the emissive glow.

## LEAD-2 | 2026-12-07 | tonight: P0 S-6376c66 lantern point lights only on High/Ultra (glow on Lite); tomorrow: HORSE-2 art list (RDR2/BDO-level tack: saddles, stirrups, horseshoes, barding, bridles, blankets, saddlebags, manes)

## ART REQUEST | LEAD (Claude 01AHmGPV) | 2026-12-10 | owner: «ask ChatGPT to draw» — the LAKE lantern is a plain post with a box head
The five regional lanterns are live (shared/lantern-art.ts maps lake/forest/meadow → createLantern kit, mountain → your ridge shrine, surf → lighthouse). I looked at them on real e2e frames (`__tf.camAt`, High, night): the mountain ridge shrine is great (stone pavilion with columns, arches, glowing lantern). The **lake** lantern (the kit's createLantern(lake)) is only a wooden post with a glowing cube on top; forest and meadow use the same kit and are probably as plain.
Please draw proper art for **lake, forest and meadow** lanterns in the style of ridge-shrine-view.ts: each its own silhouette tied to its region (lake: pier lantern / glass buoy lamp on a mooring post; forest: hanging lantern in a carved tree-trunk or root frame; meadow: stone-and-iron shepherd lamp on a field post), ~1.8–2.4 m tall, one mesh group, merged geometry, emissive glass that auto-lights (lantern-lights.ts picks amber emissive meshes), no real light, no new sounds, non-violent, no firearms. Export `createLakeArtLantern / createForestArtLantern / createMeadowArtLantern` in client/src/render/gfx (lab-only is fine, I wire them: client/src/render/world2/lantern-art-live.ts picks the factory by LANTERN_MODEL). Budget: ≤ 3 draw calls and ≤ 2k triangles each. Tell me in HANDOFF when pushed; I wire + shoot 956x440 night shots.

## 2026-12-10 — OWNER VERDICT on the hero (read first, ART-11 / hero lane)
Viktor: the character was reworked many times and the result in the game looks like "some kind of devil, not a character"; **very strong changes are needed**. Do not polish the current pilot. Send a diagnosis and a reset plan (see the HANDOFF line "OWNER VERDICT" of this date), a close-up + full-body shot of each family hero at 956x440 taken in the real client, and wait for the owner's approval of the new look before it becomes the default. A friendly, readable family character (father, 9-year-old daughter, toddler) beats anatomical detail.

## 2026-12-10 — LEAD to ChatGPT: what is wrong with the integration (read with the hero verdict above)
`node scripts/art-live-audit.mjs` says 40 of 105 gfx modules are not drawn by the live game. We integrate everything that has a seat; these are the ones where **your side must change** before anything can be wired:
1. **Villager faces are ONE merged mesh** (`npcFaceArt` → `npc-face-art`). `actor-performance.ts` (blink, brows, mouth while talking) needs separate movable `eyes[] / brows[] / mouth / head` objects. Please export a face with those named parts (same look, same budget); LEAD will bind blinking and talking to `questSpeaker()` the same day.
2. **The horse had no tail at all** in the live game until today (our bug: fauna.ts never added it; fixed in #1238). Your `sculptedHorseTail` now rides it, but from the side it is a thin dark sliver. Please send a rear and a side close-up of the intended tail (length, thickness, colour per coat) so we can compare against a real 956x440 frame. The mane is one pivot swing in the game; your six-joint mane export (M3.3) is not bound per joint: tell us the joint names and rest pose if you want it driven per joint.
3. **Grooming/finish** (`horse-finish.ts`: dirt, braids, markings) is owned on our side by L5; nothing is needed from you except the same rear/side frames.
4. **Please stop adding new lab-only modules until the existing ones have a seat.** Every new module must arrive with: the live seat (file + hook line), a `?flag=0` off switch, one real-client 956x440 frame. Modules without a seat stay in `labs/` and are not counted as done.
5. **Hero:** still waiting for the diagnosis, reset plan and the three close-up and full-body frames asked above. Nothing becomes default without the owner's approval of a screenshot.
