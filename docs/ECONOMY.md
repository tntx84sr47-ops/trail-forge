# ECONOMY — PROGRESSION-2 (ITEMS I1 / B2)

Model: `shared/progression.ts`, exact copy of the ChatGPT candidate `PROGRESSION-2-CURVES.patch` (b9f0df4), **not** the old linear 36103bcb.
XP cost at level L: L=1 → 40; L≥2 → 36+18L+(L−2)(L−1)/2 (convex). Power m(L,k)=(L−1)/(L−1+k) (diminishing, bounded). **No level ceiling.**

Wired: `gainXp` (via `gainXpP2`), `levelStats()` (the one export combat reads), gather speed/yield (`gather.ts`), animal damage, breath,
carry capacity (`35+45·m45`, bounded +45 kg), skill points (never more than still learnable), save/room migration (`normalizeAllExperience`,
all members incl. offline slices), HUD rounding. No refill on level-up: current HP/stamina/LP keep their value plus the growth of the maximum.

## Old (linear, cap 30) → new, by level

| Level | XP to next | lifetime XP | max HP | max stamina/LP | bag slots | gather speed | gather yield | animal dmg | breath s |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 40 | 0 | 100 → 100.0 | 100 → 100.0 | 16 → 16 | 1.00 → 1.00 | 1.00 → 1.00 | 1.00 → 1.00 | 20 → 20.0 |
| 5 | 132 | 314 | 140 → 173.3 | 140 → 153.3 | 18 → 18 | 1.12 → 1.16 | 1.08 → 1.07 | 1.12 → 1.08 | 22 → 23.3 |
| 15 | 397 | 2744 | 240 → 292.5 | 240 → 240.0 | 23 → 23 | 1.42 → 1.47 | 1.28 → 1.20 | 1.42 → 1.24 | 27 → 29.5 |
| 30 | 982 | 12514 | 390 → 390.0 | 390 → 310.9 | 30 → 28 | 1.87 → 1.78 | 1.58 → 1.35 | 1.87 → 1.39 | 34.5 → 35.7 |
| 50 | 2112 | 42224 | 390 → 459.3 | 390 → 361.3 | 30 → 32 | 1.87 → 2.04 | 1.58 → 1.47 | 1.87 → 1.52 | 34.5 → 40.9 |
| 150 | 13762 | 746774 | 390 → 568.3 | 390 → 440.6 | 30 → 40 | 1.87 → 2.54 | 1.58 → 1.73 | 1.87 → 1.77 | 34.5 → 50.7 |
| 300 | 49987 | 5228599 | 390 → 606.0 | 390 → 468.0 | 30 → 43 | 1.87 → 2.74 | 1.58 → 1.84 | 1.87 → 1.87 | 34.5 → 54.8 |
| 1000 | 516537 | 174695449 | 390 → 636.0 | 390 → 489.9 | 30 → 46 | 1.87 → 2.91 | 1.58 → 1.95 | 1.87 → 1.96 | 34.5 → 58.3 |

**Disclosed changes for existing players (owner decision needed if unwanted):** at level 30 max stamina/LP drop 390 → 310.9 and bag slots 30 → 28
(nothing is lost: over-cap items stay, you just cannot add more until the cap grows); level-30 gather yield 1.58 → 1.35, animal damage 1.87 → 1.39.
COMBAT reads `levelStats().maxStamina` for melee (strike.ts): level-30 melee factor 3.9 → 3.1, level 150 → 4.4.

## Cohort simulation (measured in the real game loop, `tests/items-b2.test.ts`)
Wood chopping with the basic axe, labor isolated, 60 s per cohort:

| Cohort | XP/h | wood/h | hours to next level |
|---|---|---|---|
| novice L1 | 4560 | 4560 | 0.01 |
| novice L5 | 5220 | 5520 | 0.03 |
| mid L15 | 6600 | 7920 | 0.06 |
| mid L30 | 7980 | 10680 | 0.12 |
| endgame L150 | 11400 | 19680 | 1.21 |

Chopping-only 1 → 150 ≈ 77 h (no promise; real play mixes activities, labor points and travel). Level 150 out-produces level 1 ≈ 4.3× on
wood at equal node supply (WORLD regeneration must be modelled before final density). PvP level-only factors (`pvpHp`, `pvpDamage`) exist in
the model but are **not wired** (no live PvP); limit 2.7× from levels alone, 150 → 2.23×.
