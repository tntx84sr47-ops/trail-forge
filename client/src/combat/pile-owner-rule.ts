/** S-03cb5b1 — the pure part of the foreign-pile look (pile-owner.ts draws it): whose pile, and the tag line. No three.js. */
import type { GameState, GroundDrop } from '../../../shared/types.ts';
import { pileOwner } from '../../../shared/combat/boss-pile.ts';

/** The owner of this pile when it is another member's (null: mine, or nobody's). */
export function foreignOwner(state: GameState, d: GroundDrop): string | null {
  const o = pileOwner(d);
  return o !== undefined && o !== state.activeId ? o : null;
}

/** The tag line (RU / EN). */
export function ownerTag(name: string | null, ru: boolean): string {
  if (name) return ru ? `Добыча: ${name}` : `${name}'s loot`;
  return ru ? 'Чужая добыча' : "Someone's loot";
}

