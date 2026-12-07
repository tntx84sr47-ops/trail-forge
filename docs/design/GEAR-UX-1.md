# GEAR-UX-1 — one equipment screen, "better" you can see (LEAD, 2026-12-07)

Owner feedback on loadout v1: (1) do not pop a chip, just **highlight items that are better than what the character has**;
(2) "two rows of clothes and tools — nobody does it like that": it must be **clear, logical, informative**; look at the top 5
games of the genre and be better than all of them.

**How this was researched.** One web search per game found little about exact screens (BDO: only hotkey/window names; ArcheAge: nothing
specific; Rust: nothing specific). The rows below are therefore the lead's knowledge of the games, NOT verified in-game in this session.
Sourced facts are marked [S]. Treat the table as a hypothesis for the owner to correct.

| Game | Layout | "Is this better?" | What hurts |
|---|---|---|---|
| Rust | clothing panel (6 slots) + 6-slot belt + backpack grid, side by side | none on the item; read the numbers | no comparison at all; belt vs clothing is a separate mental model |
| ArcheAge | paper doll: figure in the middle, armour left/right, weapons below | tooltip shows the equipped item beside it on hover | needs a mouse hover; gear score is a single opaque number |
| Black Desert | Equipment window (hotkey I) separate from Inventory; many slots + stones [S: wiki names the Equipment window] | tooltip numbers; players use external guides to decide ("what to upgrade next" sites exist [S]) | the game does not say what is better; fan sites fill the gap |
| Valheim | equipment slots on the left of the inventory grid; equipped items have an "E" mark | none; the player reads stats | no hint that a found item beats the worn one |
| Diablo / WoW-style RPGs | paper doll + grid; hover compare; WoW addons exist just for compare [S: ZinaGearCompare, Pawn] | green/red numbers on hover | hover-only; touch has no hover; addons needed for a score |
| MIR4 / mobile ARPGs | equipment window with **auto-equip** by Power Score [S] | single number | a score hides *why*; auto-swap surprises players |

## What we do (better than all of them, touch-first)
1. **One Equipment screen** (a tab next to Backpack), a real paper doll: left column WEAR (head, chest, legs, hands, feet, backpack),
   centre the hero + totals (armour, warmth, carry), right column HANDS (main, ranged, tool 1, tool 2, off hand, ammo) with the 1–6
   hotbar numbers printed on the slots they feed. Clothes and tools are one mental model: "what is on me".
2. **"Better" is always visible, never hover-only.** In the Backpack every item that beats the one worn in its slot carries a green ▲
   badge and a green frame; the matching slot on the Equipment tab shows "▲ 2". The HUD bag button gets a green dot. No popup, no chip.
3. **Say why, in words and numbers, not only colour.** Item card: "vs worn: armour +3 ▲ · warmth same · grade +1". A trade-off (one stat up,
   one down) is shown as "different" (amber ◆), never as better. A broken item is never "better".
4. **One tap to equip, never automatic.** The card's big button is "Wear / In hand"; nothing swaps by itself (MIR4's surprise avoided).
   Lock a slot and the ▲ for it stops. Family mode: same screen, calm wording.
5. **Reachable items first.** "Better ▲" filter chip in the Backpack lists only upgrades.

Rules kept: non-violent Family/Classic, no firearms, 75 % Legendary untouched, broken gear never deleted. Compare logic is pure
(`shared/gear-compare.ts`) and unit-tested; the screen is checked at 956x440 for topmost / overlap (e2e).

Sources: [BDO wiki: Equipment window](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=11), [BDO upgrade-order guide site](https://www.blackdesertfoundry.com/tag/what-should-i-upgrade-next), [WoW compare addon](https://www.curseforge.com/wow/addons/zinagearcompare), [MIR4 auto-equip by Power Score](https://cs.mir4global.com/post/406), [UI guide: show stat differences on hover/drag](https://www.abratabia.com/game-ui-design/inventory-ui.php).
