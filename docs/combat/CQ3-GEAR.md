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

## Stage 2 (planned)
- A measured level × grade table: Hardcore boss time at L1 / 10 / 30 / 60 × common / legendary, with a guard that high level plus legendary never trivialises a boss (lower bound in seconds).
- With ITEMS: tool roles (axe = stagger, hammer = armour break, bow = range), and grade on the ITEMS tool sheet (`weaponInfo(id, hardcore, gradeMul)` is ready).
