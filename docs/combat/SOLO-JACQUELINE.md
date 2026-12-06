# Solo balance without Jacqueline (owner clarification, 2026-12-06; was "CQ3", renamed: QA.md CQ3 is gear diversity with ITEMS)

Owner (coord/QA.md): Jacqueline becomes optional, a player-created companion. *"ITEMS/COMBAT check solo balance and quest/reward parity."*

## What Jacqueline does in combat today (shared/combat/companions.ts)
- **Family / Classic:** the AI Jacqueline soothes mobs and bosses that are after a player:
  - 2 calm per second within 6 m (8 m for bosses);
  - more when she guards a spot.
- **Hardcore:** she does not fight; she hides behind the hero (a child).
- She is never a target, and never a combat member.
- Boss puzzles and stations count players (`playersOf`), not the AI Jacqueline. So no boss mechanic needs her: lanterns, braziers, shells, mirrors, pools and nets are all worked by the members themselves.

## Measured: solo Family, a child at level 1, aiming worse, rarely dodging
How it was measured:
- K5 simulator (tests/b1-balance-sim.ts) with the new `jacqueline` option, which ticks companions with her following at 3 m.
- Mean of 6 seeds; "worst" = the slowest seed alone.
- Test: tests/cq3-solo-without-jacqueline.test.ts.

| boss | alone, mean s | alone, worst s | with Jacqueline, mean s | her share |
|---|---|---|---|---|
| boss_tinnik | 43.3 | 52.8 | 40.2 | 7 % |
| boss_breakwood | 41.8 | 49.7 | 37.8 | 9 % |
| boss_thorn_queen | 35.0 | 46.5 | 30.2 | 14 % |
| boss_murk_guardian | 23.7 | 30.7 | 23.6 | 0 % |
| boss_artel_golem | 39.0 | 46.7 | 36.9 | 5 % |
| boss_python_king | 41.8 | 49.7 | 37.8 | 9 % |
| boss_hermit_crab | 3.1 | 3.1 | 3.1 | 0 % (shells, fixed count) |
| boss_captain_soot | 7.7 | 13.8 | 7.7 | 0 % (3 net catches) |
| boss_soot_murk | 42.4 | 44.1 | 42.4 | 0 % (light rescue) |
| boss_dark_deer | 33.7 | 45.0 | 29.6 | 12 % |
| boss_squall | 41.3 | 46.7 | 37.2 | 10 % |
| boss_white_elk | 28.6 | 31.3 | 26.3 | 8 % |

**Verdict:**
- Solo balance holds without her: every combat boss is finished alone in under 53 s, with the K5 limit at 240 s. No health and no items are lost.
- With her a fight is 0–14 % faster: a help, never a requirement.
- Hardcore is identical with or without her (tested on three bosses).
- **No balance change is needed for an optional Jacqueline.**

## Quest / reward parity (read from code, not changed)
- **Il (ch2, shared/story.ts):** the boat and net stations work solo, one after the other. The "solo" toast shows only when *another online member* holds a station; the AI Jacqueline plays no part.
- **Boss rewards (boss-pile.ts) and boss bars (party scaling ×1 / ×1.5 / ×2):** they count members present at spawn, never the AI Jacqueline. A solo player gets the same pile.
- **Not checked here (other lanes):** Jacqueline story scenes, `jacqueline.ts` emotions, the ch15 choice. Those belong to the Lead / WORLD / GROK list of hard dependencies.

## Suggestions
1. If the owner wants her help to be felt, raise `JAC_SOOTHE` to 3 (about 15–20 %). Do not make it a requirement.
2. A player-created companion could reuse the same soothe hook (`helpers` in tickCompanions) with its own amount.
3. Pets already help the same way (Luna 4 skills = 1 calm per pulse). Solo players without Jacqueline can lean on the pet.
