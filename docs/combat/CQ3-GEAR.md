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

## Stage 3 (planned)
- With ITEMS: tool roles (axe = stagger, hammer = armour break, bow = range), and grade on the ITEMS tool sheet (`weaponInfo(id, hardcore, gradeMul)` is ready).
