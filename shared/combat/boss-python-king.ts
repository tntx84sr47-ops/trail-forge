/**
 * Python King (invasive swamp, ch12): "water lunge strip; slow on land".
 * The pond is the 10 m around the arena centre. In the water he is fast and his lunge is full strength; lure him
 * onto land: he crawls at half speed, his lunge tires half as much and calm/hits count ×1.4.
 */
import { near, type BossMechanic } from './boss-kit.ts';
import type { BossState } from './bosses.ts';

export const PYTHON_POND = 10;
export const pythonInWater = (b: BossState) => near(b, b.home, PYTHON_POND);

export const pythonKing: BossMechanic = {
  summary: 'Lure him out of the pond: on land he is slow, weaker and easier to calm (×1.4).',
  speed: (c) => (pythonInWater(c.b) ? 1.2 : 0.5),
  strike: (c, a) => (a.id === 'water_lunge' && !pythonInWater(c.b) ? 0.5 : 1),
  hurt: (c, _how, amount) => amount * (pythonInWater(c.b) ? 1 : 1.4),
};
