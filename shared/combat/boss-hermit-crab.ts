/**
 * Hermit Crab (galleon beach, ch13): "Family: offer a shell (calm path); Hardcore: fight".
 * Three big shells lie 10 m around the arena. Stand on one for 1 s to pick it up (the family carries it together);
 * walk within 4 m of the crab to offer it. Family: each shell calms a third of the bar and the crab rests 4 s
 * (three shells = calmed). Hardcore: an offered shell distracts it (stagger), the fight still has to be won.
 */
import { chargeStations, mem, near, num, ring, stationsOf, type BossMechanic } from './boss-kit.ts';

export const CRAB_SHELLS = 3;
export const CRAB_OFFER_R = 4;
const KEY = 'shell';
export const crabShells = (home: { x: number; z: number }) => ring(home, CRAB_SHELLS, 10, 0.4);

export const hermitCrab: BossMechanic = {
  summary: 'Pick up a shell (stand 1 s) and offer it within 4 m: Family calms a third per shell; Hardcore staggers.',
  tick(c, dt) {
    const m = mem(c.b);
    for (const _ of chargeStations(c.b, KEY, crabShells(c.b.home), c.live, dt, 1, 1.6)) {
      m.held = num(c.b, 'held') + 1;
      c.env.events.push(c.ev('station', { attack: 'shell_pick' }));
    }
    const q = num(c.b, 'quiet');
    if (q > 0) m.quiet = Math.max(0, q - dt);
    if (num(c.b, 'held') > 0 && c.live.some((p) => near(p.pos, c.b, CRAB_OFFER_R))) {
      m.held = num(c.b, 'held') - 1;
      m.given = num(c.b, 'given') + 1;
      c.env.events.push(c.ev('offer', { attack: 'shell' }));
      if (c.family) {
        m.quiet = 4;
        c.b.mode = 'idle';
        c.b.cur = null;
        c.b.aim = undefined;
        c.hurt(num(c.b, 'given') >= CRAB_SHELLS ? c.b.bar : c.b.barMax / CRAB_SHELLS, 'mech');
      } else {
        c.b.mode = 'stagger';
        c.b.t = 0;
        c.env.events.push(c.ev('stagger', { how: 'shell' }));
      }
    }
    if (num(c.b, 'quiet') > 0) return 'hold';
  },
  stations: (b) => stationsOf(b, 'shell', KEY, crabShells(b.home), 1),
};
