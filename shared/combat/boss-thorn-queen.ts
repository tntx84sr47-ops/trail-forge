/**
 * Thorn Queen (root cave, ch6): "light the glow-mushrooms to weaken the spores".
 * Four glow-mushrooms stand 6 m around the arena centre. A live member standing next to one for 1.5 s lights it
 * (shared progress; two players on one mushroom do not light it faster; walking off before it is lit resets it).
 * Each lit mushroom weakens the spore cloud by 18 %; all four open the Queen's weak spots (calm/damage ×1.5).
 * Based on the ChatGPT candidate 5116b2f (same numbers), rewritten into the one-file-per-boss format.
 * K6 boss pass (Family/Classic): while no mushroom is lit the full spore cloud blunts nets and calm (×THORN_DARK_FAMILY
 * 0.5) — nets alone won in 46.7 s against 37.3 s with the mushrooms, so the puzzle did not matter. Hardcore unchanged.
 */
import { chargeStations, litCount, ring, stationsOf, type BossMechanic } from './boss-kit.ts';
import type { BossState } from './bosses.ts';

export const THORN_CHARGE_SECONDS = 1.5;
export const THORN_TOUCH_RADIUS = 1.8;
export const THORN_RING = 6;
const KEY = 'mush';
export const thornStations = (home: { x: number; z: number }) => ring(home, 4, THORN_RING, Math.PI / 2);
export const thornLitCount = (b: BossState) => litCount(b, KEY, 4, THORN_CHARGE_SECONDS);
export const thornSporeMultiplier = (b: BossState) => 1 - 0.18 * thornLitCount(b);
export const thornVulnerability = (b: BossState) => (thornLitCount(b) === 4 ? 1.5 : 1);
/** K6: Family/Classic calm while no glow-mushroom is lit (the spores are at full strength). */
export const THORN_DARK_FAMILY = 0.5;

export const thornQueen: BossMechanic = {
  summary: 'Light the four glow-mushrooms (stand 1.5 s): spores weaker per mushroom, all four = weak spots ×1.5.',
  tick(c, dt) {
    for (const i of chargeStations(c.b, KEY, thornStations(c.b.home), c.live, dt, THORN_CHARGE_SECONDS, THORN_TOUCH_RADIUS)) {
      const s = thornStations(c.b.home)[i]!;
      c.env.events.push(c.ev('station', { x: s.x, z: s.z, attack: 'glow_mushroom', how: String(thornLitCount(c.b)) }));
    }
  },
  hurt: (c, _how, amount) => amount * thornVulnerability(c.b) * (c.family && thornLitCount(c.b) === 0 ? THORN_DARK_FAMILY : 1),
  strike: (c, a) => (a.id === 'spore_cloud' ? thornSporeMultiplier(c.b) : 1),
  stations: (b) => stationsOf(b, 'glow_mushroom', KEY, thornStations(b.home), THORN_CHARGE_SECONDS),
};
