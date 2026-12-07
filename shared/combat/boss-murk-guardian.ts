/**
 * Murk Guardian (no quest, roams the Murk): "needs two light sources on it for 10 s (calm ×2 while lit)".
 * Light sources: every live member within 6 m (their lantern) and each lit brazier within 12 m of the Guardian
 * (two braziers 9 m from the arena centre; stand 2 s to light one). Two or more lights: calm/damage ×2 and the
 * light builds up; 10 s of it opens the Guardian (stagger). Fewer than two lights: the mist shields it (×0.5).
 * Solo: one brazier + your lantern. Together: two lanterns are enough.
 * K6 boss pass: in Family/Classic the mist shields it almost fully (×GUARDIAN_FAMILY_SHIELD = 0.1) — nets alone calmed it
 * in 90 s, against its own "needs two lights"; never ×0, so a quest fight (ch4_thorn) cannot soft-lock. Hardcore ×0.5.
 */
import { chargeStations, mem, near, num, ring, stationsOf, litCount, type BossMechanic } from './boss-kit.ts';
import type { BossState } from './bosses.ts';
import type { Pl } from './mobs.ts';

export const GUARDIAN_NEED = 2;
export const GUARDIAN_OPEN_SEC = 10;
/** K6: calm through the mist with fewer than two lights, Family/Classic (Hardcore 0.5). */
export const GUARDIAN_FAMILY_SHIELD = 0.1;
const KEY = 'braz';
const LIT = 2;
export const guardianBraziers = (home: { x: number; z: number }) => ring(home, 2, 9, Math.PI / 2);

export function guardianLights(b: BossState, live: readonly Pl[]): number {
  const players = live.filter((p) => near(p.pos, b, 6)).length;
  const braz = guardianBraziers(b.home).filter((s, i) => Array.isArray(b.m?.[KEY]) && ((b.m![KEY] as number[])[i] ?? 0) >= LIT && near(s, b, 12)).length;
  return players + braz;
}

export const murkGuardian: BossMechanic = {
  summary: 'Two lights on it (lanterns within 6 m or lit braziers): calm ×2; 10 s of light opens it.',
  tick(c, dt) {
    chargeStations(c.b, KEY, guardianBraziers(c.b.home), c.live, dt, LIT, 1.8);
    const n = guardianLights(c.b, c.live);
    const m = mem(c.b);
    m.lights = n;
    if (n < GUARDIAN_NEED) return;
    m.litT = num(c.b, 'litT') + dt;
    if (m.litT >= GUARDIAN_OPEN_SEC && c.b.mode !== 'stagger' && c.b.mode !== 'phase') {
      m.litT = 0;
      c.b.mode = 'stagger';
      c.b.t = 0;
      c.env.events.push(c.ev('stagger', { how: 'light' }));
    }
  },
  hurt: (c, _how, amount) => amount * (num(c.b, 'lights') >= GUARDIAN_NEED ? 2 : c.family ? GUARDIAN_FAMILY_SHIELD : 0.5),
  stations: (b) => stationsOf(b, 'brazier', KEY, guardianBraziers(b.home), LIT),
};
export const guardianBrazierCount = (b: BossState) => litCount(b, KEY, 2, LIT);
