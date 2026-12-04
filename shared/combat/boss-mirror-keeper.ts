/**
 * Mirror Keeper (puzzle, no attacks): "turn reflected light onto it".
 * Three mirrors 11 m around the arena: stand at one for 2 s to turn it towards the Keeper. Each turned mirror
 * calms it 6/s; all three together double that. Tools do nothing (it is a puzzle, not a fight).
 */
import { chargeStations, litCount, ring, stationsOf, trickle, type BossMechanic } from './boss-kit.ts';

const KEY = 'mirror';
const LIT = 2;
export const mirrorSpots = (home: { x: number; z: number }) => ring(home, 3, 11, 0.9);

export const mirrorKeeper: BossMechanic = {
  summary: 'Turn the three mirrors (stand 2 s each): every mirror calms it 6/s, all three double it.',
  tick(c, dt) {
    for (const i of chargeStations(c.b, KEY, mirrorSpots(c.b.home), c.live, dt, LIT, 1.8)) {
      const s = mirrorSpots(c.b.home)[i]!;
      c.env.events.push(c.ev('station', { x: s.x, z: s.z, attack: 'mirror' }));
    }
    const n = litCount(c.b, KEY, 3, LIT);
    trickle(c, 'acc', n * 6 * (n === 3 ? 2 : 1), dt, 'mech');
  },
  hurt: (_c, how, amount) => (how === 'mech' || how === 'light' ? amount : 0),
  stations: (b) => stationsOf(b, 'mirror', KEY, mirrorSpots(b.home), LIT),
};
