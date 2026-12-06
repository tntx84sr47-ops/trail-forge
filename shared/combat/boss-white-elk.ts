/**
 * White Elk (mountain guardian, no quest): "calm, never slain". CQ2-d: a grounded calm encounter, no moon.
 * It trusts stillness: every live member crouching within 7 m brings 8 calm/s. Tools work as usual. The fight
 * always ends with the elk calmed, in Hardcore too.
 * - When every member in the arena is crouching, it hesitates: it walks at ELK_HESITATE × its pace.
 * - A member sprinting within 10 m startles it for ELK_STARTLE_SEC: no stillness calm until it settles.
 * - Its attacks are a real bull elk's: antler sweep, stamp (hooves along a line), bugle (the rut call that
 *   rattles everyone where you stood). No moon_call: that stays with the Dark Deer (CQ2B-GROUNDED §4).
 */
import { mem, near, num, trickle, type BossMechanic } from './boss-kit.ts';

export const ELK_STILL_PER_SEC = 8;
export const ELK_HESITATE = 0.4;
export const ELK_STARTLE_SEC = 3;
export const ELK_STARTLE_R = 10;
export const whiteElk: BossMechanic = {
  summary: 'Crouch quietly within 7 m: each still member calms it 8/s. A sprinter startles it. Never slain.',
  tick(c, dt) {
    const m = mem(c.b);
    const left = num(c.b, 'startle');
    if (c.live.some((p) => p.sprint && near(p.pos, c.b, ELK_STARTLE_R))) {
      if (left <= 0) c.env.events.push(c.ev('startle'));
      m.startle = ELK_STARTLE_SEC;
      return;
    }
    if (left > 0) {
      m.startle = Math.max(0, left - dt);
      return;
    }
    const n = c.live.filter((p) => p.crouch && !p.sprint && near(p.pos, c.b, 7)).length;
    trickle(c, 'acc', n * ELK_STILL_PER_SEC, dt, 'mech');
  },
  speed: (c) => (c.live.length > 0 && c.live.every((p) => p.crouch) ? ELK_HESITATE : 1),
  finish: () => 'calmed',
};
