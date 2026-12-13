/**
 * LEAD (owner 2026-12-09: «where is the button to call the horse / get on it»): the one rule for the big round Mount / Call button.
 * Found on the live game: the old prompt hid itself whenever ANY tamed horse existed (the ArcheAge bar was meant to own the controls),
 * but that bar hides when the horse is not summoned or more than 14 m away — so there was NO on-screen way to call the horse.
 *   riding                          -> 'dismount' (a big Dismount button; the bar's small one was not obvious. R / D-pad also dismount)
 *   horse home (not summoned)       -> 'call'   (the call brings it beside you, from any distance)
 *   summoned, farther than 14 m      -> 'call' inside the bond whistle range, else 'hide' (the map walks you to it)
 *   summoned, within mount range    -> 'ride'   (one tap, no need to open the folded bar first)
 *   summoned, 4..14 m               -> 'hide'   (the folded bar chip is there; the horse follows closer by itself)
 */
import type { GameState } from './types.ts';
import { bondCallMax } from './horse-bond.ts';

export type MountMode = 'hide' | 'ride' | 'call' | 'dismount';
/** The bar shows (and owns the controls) for a summoned horse this close. */
export const BAR_RANGE = 14;
export const RIDE_RANGE = 4;

export function mountMode(state: GameState): MountMode {
  if (state.player.mounted) return 'dismount';
  const p = state.player.position;
  let best: { d: number; h: GameState['horses'][number] } | null = null;
  for (const h of state.horses) {
    if (!h.tamed || h.mounted) continue;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    if (!best || d < best.d) best = { d, h };
  }
  if (!best) return 'hide';
  if (!best.h.summoned) return 'call';
  if (best.d <= RIDE_RANGE) return 'ride';
  if (best.d <= BAR_RANGE) return 'hide';
  return best.d <= bondCallMax(best.h) ? 'call' : 'hide';
}
