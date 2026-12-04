/**
 * Dark Deer (finale, ch16): "calm by moonlight; the Moon Deer is healed, not killed".
 * Three moon pools 12 m around the arena: stand in one for 2 s to open it to the moon. Each open pool makes every
 * calm/hit count +35 % (at night another ×1.25). The fight always ends with the deer healed (`calmed`), in
 * Hardcore too.
 */
import { chargeStations, litCount, ring, stationsOf, type BossMechanic } from './boss-kit.ts';

const KEY = 'pool';
const LIT = 2;
export const deerPools = (home: { x: number; z: number }) => ring(home, 3, 12, 0.5);

export const darkDeer: BossMechanic = {
  summary: 'Open the three moon pools (stand 2 s): +35 % each, more at night; the deer is always healed.',
  tick(c, dt) {
    for (const i of chargeStations(c.b, KEY, deerPools(c.b.home), c.live, dt, LIT, 2)) {
      const s = deerPools(c.b.home)[i]!;
      c.env.events.push(c.ev('station', { x: s.x, z: s.z, attack: 'moon_pool' }));
    }
  },
  hurt: (c, _how, amount) => amount * (1 + 0.35 * litCount(c.b, KEY, 3, LIT)) * (c.state.timeOfDay < 0.22 || c.state.timeOfDay > 0.78 ? 1.25 : 1),
  finish: () => 'calmed',
  stations: (b) => stationsOf(b, 'moon_pool', KEY, deerPools(b.home), LIT),
};
