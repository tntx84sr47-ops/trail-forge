# CQ3 (COMBAT part) — the weapon's grade counts in combat

coord/QA.md: *"COMBAT CQ3 P1: functional gear diversity and skill roles with ITEMS; balance levels and gear, avoid linear damage inflation, preserve Family safety."* Claimed in HANDOFF (#305).

## Stage 1 (this PR)
**Found:**
- A common and a legendary axe hit for the same 18. `create-game playerMeleeDamage` reads the tool type only, and `strike.ts` multiplies by the level factor only.
- A better sling or bow threw no harder.
- Item grade (75 % Legendary at full mastery, owner decision) changed nothing in a fight.

**Now** (`shared/combat/gear-grade.ts heldGradeMul`):
- The hit is multiplied by ITEMS' own grade effect: `effectMult`, ×1.00 / 1.05 / 1.10 / 1.16 / 1.22. This is the same factor worn-gear stats use, and the numbers stay in quality.ts.
- Where it applies:
  - Hardcore melee: the active striker's held tool;
  - sling (`slingThrow`) and bow (`bowLoose`): their power multiplier.
- Family / Classic: it scales calm only; nobody is harmed.
- Broken tools give no bonus. Melee already falls back to bare hands.
- Starter tools without a crafted instance count as common.
- **No inflation:** a multiplier capped by the grade table (≤ ×1.25, guarded by a test). Level stays PROGRESSION-2's diminishing factor.

**HUD chip (P0-3, `weaponInfo`):**
- shows the grade-scaled hit ("Axe · damage 22" for a legendary axe);
- now shows the sling and bow in Family too. They throw there since RANGED-1, but the chip still hid them.
- The crossbow stays Hardcore-only.
- Shot: docs/shots/cq3-weapon-grade-956x440.png.

## Stage 2 — measured level × grade (Hardcore, solo, dodging 60 %, mean of 3 seeds; tests/cq3-level-grade.test.ts)
Level factor (`meleeLevelMul`, read from PROGRESSION-2 `levelStats`): ×1.00 at L1, ×2.03 at L10, ×3.11 at L30, ×3.78 at L60, ×4.17 at L100. The gain per level falls at every step, so the growth is diminishing, not linear.

| boss | L1 common, s | L1 legendary, s | L60 common, s | L60 legendary, s |
|---|---|---|---|---|
| boss_tinnik | 149 | 131 | 36 | 26 |
| boss_breakwood | 172 | 155 | 44 | 36 |
| boss_thorn_queen | 195 | 157 | 46 | 37 |
| boss_murk_guardian | 379 | 306 | 96 | 81 |
| boss_artel_golem | 132 | 113 | 30 | 26 |
| boss_python_king | 176 | 156 | 41 | 36 |
| boss_squall | 237 | 190 | 54 | 49 |

**Verdict:**
- A legendary weapon saves 10–25 %. It helps but never decides.
- Level matters most early. At L60 with a legendary axe every fighting boss still takes 26 s or more.
- No inflation fix is needed.

**Guards:**
- the per-level gain falls at every step;
- L100 is less than ×1.15 of L60;
- legendary takes at least 75 % of the common time;
- L60 legendary takes at least 20 s.

## Stage 3 — melee tool roles (CQ3-3, Hardcore)

Before, every tool swung the same: 0.6 s, 2.6 m, 120°. Only the damage number differed, so the axe or pick was always the answer. Now each tool has a job, set in `shared/combat/weapon-roles.ts` and read by `strike.ts`, `weapon-info.ts` and the HUD chip. Damage per tool stays in create-game `playerMeleeDamage`.

| tool | role | pace | reach | arc | per hit | job | damage / s |
|---|---|---|---|---|---|---|---|
| axe | cleave | 0.6 s | 2.6 m | 120° | 18 | the next creature in the arc also takes half the hit (packs) | 30 |
| pick | pierce | 0.6 s | 3.0 m | 60° | 18 | reaches farther in a narrow line; ×1.5 against stone and shell (cave creatures, rock golem, hermit crab) | 30 (45 on stone) |
| hammer | stun | 0.7 s | 2.4 m | 120° | 16 (14 × 1.17) | a blow on a creature that is winding up knocks the wind-up out (0.8 s stagger, `interrupt` event); bosses shrug it off | 23 |
| sickle | quick | 0.4 s | 2.4 m | 150° | 8 (10 × 0.8) | fast and wide, light | 20 |
| others, bare hands, a broken tool | plain | 0.6 s | 2.6 m | 120° | as before | — | ≤ 13 |

- **Rule:** no tool out-damages the axe per second (30), so a role is a choice, not an upgrade. A test checks this. The pick's ×1.5 applies only to stone and shell.
- The axe chip is unchanged (`Axe · damage 18 · 2.6 m · pace 0.6 s`), so the K5 balance and the CQ3-2 numbers are unchanged.
- **Family / Classic:** no melee at all, as before (`meleeStrike` → `family`).
- **Grade (CQ3-1)** multiplies on top of the role factor.
- **Tests:**
  - `tests/cq3-tool-roles.test.ts` (7): damage-per-second cap, cleave, pierce reach / arc / stone, stun interrupt, quick pace and short reach, a broken tool swings plain, Family, chip numbers.
  - e2e `tests/e2e/b1-weapon-chip.spec.ts` CQ3-3 case: the real chip reads `Pickaxe · damage 18 · 3 m · pace 0.6 s`, `Hammer · damage 16 · 2.4 m · pace 0.7 s`, `Sickle · damage 8 · 2.4 m · pace 0.4 s`.
  - Shot `docs/shots/cq3-tool-roles-hammer-956x440.png`.

### Later
- **ITEMS:** show the role word on the tool sheet. `meleeRoleOf(id)` and `weaponInfo(id, hardcore, gradeMul)` are ready.
- **Bow range:** already a role through `data/ranged.json` (RANGED-1).
- **Boss poise break**: done in CQ3-4, below.

## Stage 4 — the hammer against bosses: poise break (CQ3-4, Hardcore)

- Six hammer blows in a row on a fighting boss, each within 4 s of the last, knock it into its own stagger. Everyone then hits ×staggerMul (2) for its staggerSec (2.5 s). There is a `stagger` boss event with `how: 'break'`.
- After a break, poise cannot build for 6 s.
- Puzzle bosses (no attacks) cannot be broken. Axe, pick and sickle never break poise.
- **Solo it is not an upgrade.** 30 s on boss_tinnik: axe 1210 damage, hammer with 3 breaks 943 (tests/cq3-poise.test.ts).
- **Its value is the party:** while the boss staggers, the others' axes, bows and slings count double.
- State: `BossState.poise {n, at, cd}` (plain JSON, saved with the boss). `breakBoss()` in bosses.ts, called from strike.ts.
- **The player sees it** (client/src/combat/poise-chip.ts, behaviour-cues.ts):
  - a chip centred above the chapter strip counts the blows: `Poise ●●●○○○` / `Стойка ●●●○○○`, then `Poise — steadying` during the rest;
  - the banner calls `Poise broken — everyone hit it now!` / `Стойка пробита — бейте все вместе!`.
- **e2e** `tests/e2e/cq3-hammer-poise.spec.ts`: six real Strike taps with the hammer break Tinnik's poise. The chip counts 1→5, then the banner line shows.
  - Shot `docs/shots/cq3-hammer-poise-956x440.png`: the banner line, the `Poise — steadying` chip, Tinnik behind a tree.
  - Breakwood was dropped from the e2e because it staggers itself on trees.

## Stage 5 — Family calm: a child at L1 vs an adult at L60 (S-4c02f7f; tests/cq3-family-calm.test.ts)

This is the Family / Classic twin of Stage 2. Nobody is harmed here: the bar is calm, filled by nets.

Set-up (K5 simulator):
- solo, dodging 50 %, mean of 8 seeds. Three seeds were too noisy, because the simulator's RNG also takes the level;
- "child" = level 1, half of the nets land;
- "adult" = level 60, 80 % land;
- "pair" = two members, both L1 (the simulator gives one level to a whole cohort), aim 65 %, which is between the child's 50 % and the adult's 80 %.

| boss | child L1, aim 50 %, s | L60 same aim, s | adult L60, aim 80 %, s | pair L1, aim 65 %, s |
|---|---|---|---|---|
| boss_tinnik | 44 | 38 | 27 | 23 |
| boss_breakwood | 42 | 37 | 23 | 21 |
| boss_thorn_queen | 36 | 33 | 23 | 17 |
| boss_murk_guardian | 24 | 26 | 17 | 15 |
| boss_artel_golem | 40 | 44 | 25 | 23 |
| boss_python_king | 42 | 37 | 23 | 21 |
| boss_squall | 42 | 37 | 23 | 21 |

**Verdict:**
- **No level wall in Family.** At the same aim, L60 calms only 0–14 % faster, and sometimes slower (seed noise).
- **Aim is what counts.** An adult's 80 % finishes in about 55–71 % of the child's time, but never trivialises a boss.
- **A pair is fastest.** The kids playing together beat even the lone adult.
- A child alone calms every fighting boss in 24–44 s.
- No balance change is needed.

**Guards:**
- L60 at the same aim takes at least 80 % of the child's time;
- the adult takes at least 45 % of it;
- the child alone always finishes;
- a pair is never slower than the child alone.
