/**
 * White Elk (mountain guardian, no quest): "calm, never slain".
 * It trusts stillness: every live member crouching within 7 m brings 8 calm/s. Tools work as usual. The fight
 * always ends with the elk calmed, in Hardcore too.
 */
import { near, trickle, type BossMechanic } from './boss-kit.ts';

export const ELK_STILL_PER_SEC = 8;
export const whiteElk: BossMechanic = {
  summary: 'Crouch quietly within 7 m: each still member calms it 8/s. Never slain.',
  tick(c, dt) {
    const n = c.live.filter((p) => p.crouch && !p.sprint && near(p.pos, c.b, 7)).length;
    trickle(c, 'acc', n * ELK_STILL_PER_SEC, dt, 'mech');
  },
  finish: () => 'calmed',
};
