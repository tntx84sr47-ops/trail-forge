/**
 * Soot in the Murk (sinking ship, ch15): "Family: rescue by light, never harmed; Hardcore: fight then choice".
 * Family: nets, darts, lassos and slings do nothing to him — he is a person lost in the Murk. Stand near him with
 * your lantern (6 m): each member brings 10 calm/s; three ship lanterns 10 m around (stand 2 s to light one) add
 * +50 % each. Hardcore: a normal fight, the lanterns still help; the quest asks spare/fight afterwards.
 */
import { chargeStations, litCount, near, ring, stationsOf, trickle, type BossMechanic } from './boss-kit.ts';

const KEY = 'lamp';
const LIT = 2;
export const SOOT_MURK_LIGHT_PER_SEC = 10;
export const sootMurkLanterns = (home: { x: number; z: number }) => ring(home, 3, 10, 0.2);

export const sootMurk: BossMechanic = {
  summary: 'Family: rescue him with light only — stand near with lanterns, light the three ship lanterns.',
  tick(c, dt) {
    chargeStations(c.b, KEY, sootMurkLanterns(c.b.home), c.live, dt, LIT, 1.8);
    const n = c.live.filter((p) => near(p.pos, c.b, 6)).length;
    const lit = litCount(c.b, KEY, 3, LIT);
    trickle(c, 'acc', n * SOOT_MURK_LIGHT_PER_SEC * (1 + 0.5 * lit), dt, 'light');
  },
  hurt: (c, how, amount) => (c.family && how !== 'light' && how !== 'mech' ? 0 : amount),
  stations: (b) => stationsOf(b, 'brazier', KEY, sootMurkLanterns(b.home), LIT),
};
