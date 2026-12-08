# COMBAT plan — the child is the parent's squire in Family boss fights (S-3fd4737, owner batch 2 Q1)

Status: **APPROVED by LEAD 2026-12-08** (inbox-claude.md ANSWER): real transfer, boss fights only, thank-you + count (no XP), SQ4 later. Build SQ1-SQ3, one PR per stage. Author: COMBAT claude5.

## What is already true (read in the code, not assumed)
- The child is never a target in Family / Classic: `targetable()` (shared/combat/companions.ts) is checked by mob
  strikes (mobs.ts:305, :561), boss strikes (bosses.ts:312) and prowl. `isChildMember()` covers a child profile,
  Jacqueline, and the K13 hello kind (child / toddler). So "never punished for not dodging" already holds for damage
  and tiredness; this plan adds the *role*, not more protection.
- Each room member has its own bag (`state.slices[pid].inventory`); ITEMS owns the bag functions (shared/inventory.ts:
  `takePlain`, `addItem`, `takeGradedStack`, `addGradedStack`, `takeUid`, `putUnique`) and the weight rules (weight.ts).
- Ranged ammo per tool is data (data/ranged.json + shared/combat/ranged.ts): sling → stones, net gun → nets, dart rifle
  → darts, bow / crossbow → arrows / bolts (Hardcore only).

## Proposal (3 small stages, each its own PR)
**SQ1 — the squire spot (shared, COMBAT files only).** New `shared/combat/squire.ts`. While a boss is up in a gentle
world and a child member and an adult member are both inside its arena, the child gets a squire spot 2.5 m behind the
nearest adult (on the side away from the boss), recomputed each tick. Nothing pulls the child there: it is a soft
ground ring + one banner line («Встань за папой — подавай ему вещи» / «Stand behind Dad — hand him things»; "the
grown-up" when the adult's name is unknown). Telegraph decals that would cover the spot are drawn without it (cosmetic;
the child is never hit anyway). Hardcore: off (a child cannot be in a Hardcore world).

**SQ2 — Hand over (server-authoritative).** One new command `{ type: 'squireGive', to: pid, itemId, qty }` (types.ts:
1 COMBAT line in the union; create-game.ts / room-sim.ts: the handler hook). Allowed only from a child member, during a
gentle boss fight, within 4 m of that adult. It moves items from the child's bag to the adult's bag with ITEMS'
functions (plain stacks with `takePlain` / `addItem`, graded ones with `takeGradedStack` / `addGradedStack`, a single
tool by uid with `takeUid` / `putUnique`) and refuses when the adult's bag is full or over the weight limit (ITEMS
rules, read only). What can be handed: ammo for the adult's tool in hand, food, a working copy of a broken tool, a
lantern. Offline adults: refused (their character is invulnerable and frozen).

**SQ3 — the chip and the thank-you (client, COMBAT files).** `client/src/combat/squire-chip.ts`: on the child's phone,
one big chip (≥ 56 px at 956x440) with the adult's most urgent need — «Подать: 5 камней» / «Hand over: 5 stones» —
ordered: ammo < 5 for the tool in hand → food when stamina < 30 % → a broken tool → lantern at night. One tap = one
`squireGive`. The adult sees a toast «Жаклин подала тебе 5 камней — спасибо!»; the child gets «Папа говорит спасибо!»
(kid toasts ≤ 48 chars) and a count on the boss finish card («Помогла 4 раза» / «Helped 4 times»). No new sound (the
existing pickup sound plays on the adult's phone).

## Questions for LEAD (and ITEMS through LEAD)
1. Is a real transfer (child's bag → parent's bag) right, or should the parent pre-fill a "squire pouch" the child
   carries? COMBAT prefers the real transfer (no new storage, nothing to migrate).
2. Boss fights only (as the owner said), or also big mob packs? COMBAT proposes boss fights only in SQ1–SQ3.
3. The child's reward: only the thank-you + the finish-card count, or a little helper XP (ITEMS skills.ts)?
4. Solo (the AI Jacqueline, docs/combat/SOLO-JACQUELINE.md): should the AI Jacqueline do the same job from the family
   store? COMBAT proposes a later stage SQ4, after the owner has seen SQ3 in a two-phone game.

## Files and hot-file budget
New: shared/combat/squire.ts, client/src/combat/squire-chip.ts, tests/sq*-*.test.ts, tests/e2e/sq*-*.spec.ts.
COMBAT-owned: server/world/room-sim.ts, server/world/wire.ts, client/src/combat/boss-render.ts.
Hot: types.ts 1 line, create-game.ts ≤ 4 lines (command hook), i18n strings via the existing COMBAT block.
Tests per stage: unit (rules), a two-member RoomSim test (bags before / after, refusals), an e2e with two pages
(the child taps the chip, the parent's bag grows, both see their line) at 956x440.
