/**
 * Squall (storm bird, no quest): "dive strip, storm ring".
 * From phase 2 it circles in the air between attacks: lassos and melee cannot reach it (nets, darts, slings,
 * bows and crossbows can). After a dive it sits on the ground for 3 s, ruffled: every calm/hit counts ×1.5.
 */
import { mem, num, type BossMechanic } from './boss-kit.ts';
import type { BossState } from './bosses.ts';

export const SQUALL_GROUND_SEC = 3;
export const squallAirborne = (b: BossState): boolean =>
  b.phase >= 2 && num(b, 'ground') <= 0 && (b.mode === 'approach' || b.mode === 'idle' || b.mode === 'recover');

export const squall: BossMechanic = {
  summary: 'Phase 2+: it flies (no lasso/melee); after its dive it lands for 3 s — act then (×1.5).',
  tick(c, dt) {
    const g = num(c.b, 'ground');
    if (g > 0) mem(c.b).ground = Math.max(0, g - dt);
    mem(c.b).air = squallAirborne(c.b) ? 1 : 0;
  },
  afterAttack(c, a) {
    if (a.id === 'dive') {
      mem(c.b).ground = SQUALL_GROUND_SEC;
      c.env.events.push(c.ev('exposed', { attack: a.id }));
    }
  },
  hurt(c, how, amount) {
    if (squallAirborne(c.b) && (how === 'lasso' || how === 'melee')) return 0;
    return amount * (num(c.b, 'ground') > 0 ? 1.5 : 1);
  },
};
