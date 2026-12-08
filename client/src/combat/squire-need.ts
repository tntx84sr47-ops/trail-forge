/**
 * SQ3 (S-3fd4737) — what the child's "Hand over" chip offers (pure: no DOM, no three.js; root tests import it).
 * The child's client holds the grown-up's slice (bag, hotbar, vitals: client/src/net/replica.ts), so the chip shows the
 * grown-up's most urgent real need that the child can meet, in this order (LEAD-approved plan):
 *   1. ammo for the tool in his hand (a bow: arrows; gentle worlds spend blunt arrows) when he has < AMMO_LOW;
 *   2. food when his stamina or hunger is under 30 %;
 *   3. a working copy of his tool when the one in his hand is broken.
 * Nothing needed (or nothing to give) → no chip: a child who does nothing is never blamed (LEAD (c)).
 * A need the server would refuse (her last food, the only tool in her hand, too far) shows greyed with the reason.
 */
import type { GameState, InvStack } from '../../../shared/types.ts';
import { squireOf, SQUIRE_FOOD, SQUIRE_GIVE_R, type GiveRefusal } from '../../../shared/combat/squire.ts';
import { arrowItem } from '../../../shared/combat/bow-draw.ts';

export const AMMO_LOW = 5;
export const AMMO_GIVE = 5;

export interface Need {
  to: string;
  itemId: string;
  qty: number;
  uid?: string;
  /** Set when the server would refuse: the chip is grey and says why. */
  blocked?: GiveRefusal;
}

const total = (inv: readonly InvStack[], id: string): number => inv.reduce((n, r) => n + (r.id === id && r.uid === undefined ? (r.qty ?? 1) : 0), 0);
const dur = (r: InvStack): number => (r as { dur?: number }).dur ?? 1;

export function needOf(state: GameState): Need | null {
  const me = state.activeId;
  const spot = squireOf(state, me);
  if (!spot) return null;
  const ad = state.slices?.[spot.adult];
  if (!ad) return null;
  const mine = state.inventory;
  const far = Math.hypot(ad.player.position.x - state.player.position.x, ad.player.position.z - state.player.position.z) > SQUIRE_GIVE_R;
  const out = (n: Need): Need => (far && !n.blocked ? { ...n, blocked: 'far' } : n);
  const inHand = ad.hotbar?.[ad.hotbarIndex] as string | undefined;
  // 1. ammo for his bow
  if (inHand === 'bow') {
    const ammo = arrowItem(state);
    const have = total(mine, ammo);
    if (total(ad.inventory, ammo) < AMMO_LOW && have > 0) return out({ to: spot.adult, itemId: ammo, qty: Math.min(AMMO_GIVE, have) });
  }
  // 2. food when he is tired or hungry
  const v = ad.vitals;
  const low = v.stamina < 0.3 * (v.maxStamina || 100) || (v.hunger ?? 100) < 30;
  if (low) {
    const food = SQUIRE_FOOD.find((f) => total(mine, f) > 0);
    if (food) {
      const all = SQUIRE_FOOD.reduce((n, f) => n + total(mine, f), 0);
      return out({ to: spot.adult, itemId: food, qty: 1, ...(all <= 1 ? { blocked: 'last_food' as const } : {}) });
    }
  }
  // 3. a working copy of his broken tool
  if (inHand) {
    const held = ad.inventory.find((r) => r.id === inHand && r.uid !== undefined && (r as { eq?: number }).eq) ?? ad.inventory.find((r) => r.id === inHand && r.uid !== undefined);
    if (held && dur(held) <= 0) {
      const spare = mine.find((r) => r.id === inHand && r.uid !== undefined && dur(r) > 0);
      if (spare) {
        const onlyInHand = state.hotbar[state.hotbarIndex] === inHand && mine.filter((r) => r.id === inHand).length <= 1;
        return out({ to: spot.adult, itemId: inHand, qty: 1, uid: String(spare.uid), ...(onlyInHand ? { blocked: 'in_hand' as const } : {}) });
      }
    }
  }
  return null;
}

/** «Помощь оруженосца: 4» on the finish banner of the fight she helped in (nothing when she did not hand anything). */
export function helpLine(state: GameState, bossUid: string, ru: boolean): string {
  const c = state.combat;
  const n = c?.sqBoss === bossUid ? (c.sqHelp?.[state.activeId] ?? 0) : 0;
  if (n <= 0) return '';
  return ru ? ` · помощь оруженосца: ${n}` : ` · squire help: ${n}`;
}
