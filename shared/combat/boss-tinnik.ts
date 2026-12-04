/**
 * Tinnik (Moon Grotto, ch3): "mud giant; sink circles, mud wave strip".
 * His mud shell is thick: after a mud slam or a sink he is stuck for 3 s (the mud slides off) and every calm/hit
 * counts ×1.6 — dodge the telegraph, then act. While the shell is on, hits count ×0.8.
 */
import { mem, num, type BossMechanic } from './boss-kit.ts';

export const TINNIK_STUCK_SEC = 3;
export const tinnik: BossMechanic = {
  summary: 'Dodge the slam or sink, then act while he is stuck in his own mud (×1.6 for 3 s).',
  tick(c, dt) {
    const left = num(c.b, 'stuck');
    if (left > 0) mem(c.b).stuck = Math.max(0, left - dt);
  },
  afterAttack(c, a) {
    if (a.id === 'mud_slam' || a.id === 'sink') {
      mem(c.b).stuck = TINNIK_STUCK_SEC;
      c.env.events.push(c.ev('exposed', { attack: a.id }));
    }
  },
  hurt: (c, _how, amount) => amount * (num(c.b, 'stuck') > 0 ? 1.6 : 0.8),
};
