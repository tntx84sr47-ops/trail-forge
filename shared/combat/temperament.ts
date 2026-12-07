/**
 * COMBAT CQ2-f — daylight temperament of grounded wildlife (docs/combat/CQ2B-GROUNDED.md §5). Pure, deterministic.
 * Real wolves seldom go for a group in daylight, and a wild boar would rather stand and watch than charge, unless you
 * blunder into it. So, in daylight (not dusk, not night):
 * - wolves (role flank) shadow a GROUP at WOLF_SHADOW_R m: circling, watching, never closing in. A group = the target
 *   has another awake member (a real player) within GROUP_R m; Jacqueline does not count (she is at a lone player's
 *   side by default and fights alongside in Hardcore). A lone player, dusk or night: the wolves hunt as before.
 * - a boar (role charge) that has not been hit stands its ground and watches until you come within BOAR_SURPRISE_R m.
 * A creature that has been hit is provoked and fights as before. Family / Classic stay non-violent either way.
 */
import type { GameState } from '../types.ts';
import type { MobState, Pl } from './mobs.ts';

/** Daylight: after dawn, before dusk (mobs.ts isNight is < 0.22 or > 0.78; dusk = 0.70..0.78). */
export const isDaylight = (state: GameState): boolean => state.timeOfDay >= 0.22 && state.timeOfDay < 0.7;
export const GROUP_R = 10;
export const WOLF_SHADOW_R = 10;
export const BOAR_SURPRISE_R = 7;

/** A creature that has been hit (calm or damage) is provoked: no more daylight restraint. */
export const provoked = (m: MobState): boolean => m.bar < m.barMax;

/** Does the target have company: another awake member within GROUP_R? */
export function inGroup(t: Pl, awake: readonly Pl[]): boolean {
  return awake.some((p) => p.id !== t.id && Math.hypot(p.pos.x - t.pos.x, p.pos.z - t.pos.z) <= GROUP_R);
}

/** Wolves in daylight keep off a group. */
export const wolfShy = (state: GameState, m: MobState, t: Pl, awake: readonly Pl[]): boolean => isDaylight(state) && !provoked(m) && inGroup(t, awake);

/** A boar in daylight stands and watches until you come close. */
export const boarWatches = (state: GameState, m: MobState, d: number): boolean => isDaylight(state) && !provoked(m) && d > BOAR_SURPRISE_R;
