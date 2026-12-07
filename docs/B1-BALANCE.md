# B1 balance (QUEUE-COMBAT K5)

Simulator: `tests/b1-balance-sim.ts`; tables: `node scripts/sim-combat.mjs`; pinned assertions: `tests/b1-balance.test.ts`.

## How the simulator plays
- Only the combat systems tick (tickMobs + tickBosses at 20 Hz, simTime advanced for melee cooldowns): every fight in this file runs in ~3 s total, deterministic (one seeded RNG for dodge rolls and net hits).
- Cohort = 1–3 members at a level; health/stamina from `levelStats(level)`, melee × `meleeLevelMul(level)` (ITEMS lane's progression is only read).
- **Family / Classic** (same combat rules in code: `familyMode`): a net every 1.5 s; a child hits 50 % and dodges 20 %, an adult 70 % / 50 % (multi-member columns: 60 % / 50 %). The boss's own puzzle first (lanterns, shells, mirrors, pools); Captain Soot's net marks are display-only.
- **Hardcore**: an axe (18) on the 0.6 s melee cooldown, used 70 % of the time (moving, looking, dodging); dodge 50 %. Puzzle bosses and Soot in the Murk: stations first. A knock-out = 30 s walk back from camp, back with 60 % health (the game's rule: carried to camp with 30 %).
- The fight is 200 m from camp, members keep 2.4 m on their own side of the target and step out of a telegraph they stand in with the dodge chance.
- Optimistic on purpose (perfect positioning, every swing in reach): real fights take longer, never shorter.

## Targets (pinned in tests/b1-balance.test.ts)
| Rule | Target |
|---|---|
| Family: a child alone at level 1, every boss | finished ≤ 4 min; no health, no items, no knock-out; fighting bosses ≥ 15 s (Hermit Crab / Captain Soot are 3 offers / 3 catches by design) |
| Family: 3 members | every boss ≤ 2 min, never slower than one member |
| Family: every mob pack | calmed ≤ 60 s by a child, nobody hurt |
| Hardcore: 2 adults at level 5, every fighting boss | 20–120 s, ≤ 1 knock-out |
| Hardcore: a level-1 player alone, every chapter boss | finished ≤ 10 min (retries allowed): hard, never impossible |
| Hardcore: dodging | no dodge costs > 2× the health of good dodging |
| Hardcore: level 150 alone | no fight shorter than 15 s |
| Hardcore: every mob pack, level 1 alone | won with ≤ 1 knock-out |

## Changes made by K5
- **data/bosses.json:** fighting bosses calm ×2.5 and hp ×3 over the C1 values (Il, story-driven, unchanged; puzzle bosses unchanged). Before: a level-5 pair beat a chapter boss in 11–23 s and a child calmed one in 7–23 s.
- **Party scaling** (`partyBarMul`, shared/combat/bosses.ts): members in the arena when the boss arrives → bar ×1 / ×1.5 / ×2 for 1 / 2 / 3 (+50 % each); puzzle bosses never scale (the puzzle is the bar). Dungeon packs scale separately (K4: adult 1, child 0.75, Jacqueline 0.5 → +40 % per member).
- **Bug fixed (Family soft-lock):** the Lost Lights Turtle took lights during its phase pause without calming; if all five were handed over that way it could never be calmed. Lights now wait for the pause to end.
- Rematch tiers (+15 % per earlier win, max +45 %) still stack on top; telegraph floors never change.

## Findings (not changed here)
- Mobs alone are quick (a pack in 1–14 s): their danger is numbers, ambush tactics and night spawns, not bars — keep as is.
- The Murk Guardian alone in Hardcore at level 1 takes 12 min with 13 knock-outs: its notes ask for two lights (×2); the simulator does not light them in Hardcore, real players should. Optional boss (no chapter).
- Family time barely depends on level (nets calm a fixed 45): growth there is in stamina/tiredness, by design.

## Tables (seed 5; refreshed in COMBAT K6, 2026-12-07)

### Bosses — Family / Classic (seconds to calm; never health)

| | child alone | adult alone | 2 members | 3 members |
|---|---|---|---|---|
| tinnik | 45 | 24 | 28 | 22 |
| breakwood | 47 | 21 | 25 | 18 |
| thorn_queen | 37 | 22 | 19 | 15 |
| murk_guardian | 22 | 17 | 20 | 14 |
| artel_golem | 43 | 23 | 39 | 19 |
| python_king | 47 | 21 | 25 | 18 |
| hermit_crab | 3 | 3 | 3 | 3 |
| captain_soot | 8 | 3 | 3 | 2 |
| soot_murk | 42 | 42 | 32 | 29 |
| dark_deer | 34 | 21 | 19 | 16 |
| squall | 47 | 21 | 25 | 18 |
| white_elk | 30 | 19 | 17 | 13 |
| mirror_keeper | 16 | 16 | 16 | 16 |
| lost_lights_turtle | 9 | 9 | 6 | 6 |

### Bosses — Hardcore (seconds · knock-outs · health lost)

| | L1 ×1 | L1 ×3 | L5 ×1 | L5 ×3 | L15 ×1 | L15 ×3 | L50 ×1 | L50 ×3 | L150 ×1 | L150 ×3 |
|---|---|---|---|---|---|---|---|---|---|---|
| tinnik | 156 · 1 KO · −100 | 80 · 2 KO · −200 | 113 · 1 KO · −173 | 49 · 0 KO · −108 | 50 · 0 KO · −96 | 30 · 0 KO · −36 | 38 · 0 KO · −36 | 22 · 0 KO · −18 | 23 · 0 KO · −36 | 19 · 0 KO · −12 |
| breakwood | 176 · 1 KO · −100 | 113 · 2 KO · −236 | 146 · 1 KO · −173 | 59 · 0 KO · −186 | 57 · 0 KO · −210 | 38 · 0 KO · −78 | 40 · 0 KO · −96 | 31 · 0 KO · −48 | 34 · 0 KO · −66 | 26 · 0 KO · −42 |
| thorn_queen | 187 · 1 KO · −100 | 101 · 1 KO · −172 | 144 · 1 KO · −173 | 60 · 0 KO · −126 | 72 · 0 KO · −120 | 38 · 0 KO · −78 | 41 · 0 KO · −66 | 30 · 0 KO · −48 | 33 · 0 KO · −66 | 26 · 0 KO · −42 |
| murk_guardian | 376 · 1 KO · −100 | 41 · 0 KO · −42 | 258 · 1 KO · −173 | 31 · 0 KO · −24 | 152 · 0 KO · −276 | 19 · 0 KO · −48 | 102 · 0 KO · −204 | 19 · 0 KO · −0 | 75 · 0 KO · −186 | 17 · 0 KO · −12 |
| artel_golem | 130 · 1 KO · −100 | 64 · 0 KO · −90 | 82 · 0 KO · −138 | 42 · 0 KO · −120 | 45 · 0 KO · −108 | 27 · 0 KO · −96 | 38 · 0 KO · −24 | 23 · 0 KO · −12 | 22 · 0 KO · −30 | 19 · 0 KO · −12 |
| python_king | 177 · 1 KO · −100 | 107 · 2 KO · −200 | 141 · 1 KO · −173 | 59 · 0 KO · −102 | 66 · 0 KO · −132 | 35 · 0 KO · −96 | 47 · 0 KO · −78 | 28 · 0 KO · −48 | 32 · 0 KO · −54 | 26 · 0 KO · −30 |
| hermit_crab | 186 · 1 KO · −100 | 103 · 1 KO · −148 | 168 · 1 KO · −173 | 62 · 0 KO · −138 | 73 · 0 KO · −150 | 38 · 0 KO · −78 | 41 · 0 KO · −84 | 31 · 0 KO · −48 | 34 · 0 KO · −66 | 26 · 0 KO · −36 |
| captain_soot | 171 · 1 KO · −100 | 90 · 1 KO · −178 | 131 · 1 KO · −173 | 54 · 0 KO · −66 | 62 · 0 KO · −78 | 31 · 0 KO · −60 | 43 · 0 KO · −54 | 27 · 0 KO · −48 | 35 · 0 KO · −42 | 21 · 0 KO · −24 |
| soot_murk | 96 · 1 KO · −100 | 42 · 0 KO · −72 | 65 · 0 KO · −84 | 34 · 0 KO · −132 | 46 · 0 KO · −90 | 28 · 0 KO · −42 | 38 · 0 KO · −54 | 23 · 0 KO · −54 | 33 · 0 KO · −42 | 22 · 0 KO · −42 |
| dark_deer | 230 · 1 KO · −100 | 123 · 1 KO · −184 | 167 · 1 KO · −173 | 80 · 1 KO · −221 | 88 · 0 KO · −174 | 47 · 0 KO · −150 | 63 · 0 KO · −84 | 38 · 0 KO · −60 | 42 · 0 KO · −66 | 29 · 0 KO · −54 |
| squall | 231 · 1 KO · −100 | 135 · 2 KO · −200 | 167 · 1 KO · −173 | 67 · 0 KO · −156 | 102 · 0 KO · −180 | 47 · 0 KO · −108 | 53 · 0 KO · −96 | 37 · 0 KO · −72 | 40 · 0 KO · −84 | 28 · 0 KO · −48 |
| white_elk | 179 · 1 KO · −100 | 103 · 1 KO · −170 | 147 · 1 KO · −173 | 63 · 0 KO · −108 | 89 · 0 KO · −110 | 38 · 0 KO · −68 | 47 · 0 KO · −82 | 30 · 0 KO · −60 | 40 · 0 KO · −38 | 26 · 0 KO · −42 |
| mirror_keeper | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 | 16 · 0 KO · −0 |
| lost_lights_turtle | 9 · 0 KO · −0 | 6 · 0 KO · −0 | 9 · 0 KO · −0 | 6 · 0 KO · −0 | 9 · 0 KO · −0 | 6 · 0 KO · −0 | 9 · 0 KO · −0 | 6 · 0 KO · −0 | 9 · 0 KO · −0 | 6 · 0 KO · −0 |

### Mobs (one pack) — Family / Classic

| | child alone | adult alone |
|---|---|---|
| mist_wisp | 1 | 1 |
| shadow_leaper | 0 | 0 |
| light_eater | 2 | 2 |
| murk_slug | 1 | 1 |
| murk_guardian | 14 | 9 |
| murk_swarm | 1 | 1 |
| touched_wolf | 12 | 9 |
| touched_boar | 2 | 2 |
| touched_raven | 0 | 0 |
| touched_raccoon | 0 | 0 |
| touched_pike | 2 | 2 |
| touched_gator | 11 | 3 |
| touched_eel | 2 | 2 |
| cave_bat | 11 | 3 |
| ore_beetle | 2 | 2 |
| murk_mole | 2 | 2 |
| harvestman_spider | 0 | 0 |
| artel_scout | 2 | 2 |
| artel_thug | 2 | 2 |
| artel_archer | 2 | 2 |
| artel_arsonist | 2 | 2 |
| artel_drover | 2 | 2 |

### Mobs (one pack) — Hardcore

| | L1 ×1 | L5 ×1 | L15 ×1 | L50 ×1 | L150 ×1 |
|---|---|---|---|---|---|
| mist_wisp | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| shadow_leaper | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| light_eater | 4 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| murk_slug | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| murk_guardian | 11 · 0 KO · −18 | 8 · 0 KO · −0 | 3 · 0 KO · −18 | 3 · 0 KO · −18 | 2 · 0 KO · −0 |
| murk_swarm | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_wolf | 6 · 0 KO · −0 | 4 · 0 KO · −0 | 2 · 0 KO · −0 | 3 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_boar | 6 · 0 KO · −0 | 3 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_raven | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_raccoon | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_pike | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_gator | 8 · 0 KO · −0 | 4 · 0 KO · −0 | 3 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 |
| touched_eel | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| cave_bat | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| ore_beetle | 4 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| murk_mole | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| harvestman_spider | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| artel_scout | 4 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| artel_thug | 6 · 0 KO · −0 | 4 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| artel_archer | 8 · 0 KO · −0 | 8 · 0 KO · −0 | 8 · 0 KO · −0 | 8 · 0 KO · −0 | 1 · 0 KO · −0 |
| artel_arsonist | 4 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |
| artel_drover | 5 · 0 KO · −0 | 3 · 0 KO · −0 | 2 · 0 KO · −0 | 1 · 0 KO · −0 | 1 · 0 KO · −0 |

_2004 ms, seed 5_
