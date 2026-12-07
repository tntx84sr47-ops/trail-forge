/**
 * Artel Golem (mines, ch9): "rock golem of the mines; cores become moonstone".
 * After the drill sweep its chest vents for 3 s: the glowing core is open (calm/damage ×2). Each core pulse leaves a
 * moonstone on the ground (max 3); a member who steps on one picks it up and the golem loses 4 % of its bar.
 * K6 boss pass (Family/Classic): outside the vent its rock hide shrugs nets off (×GOLEM_HIDE_FAMILY 0.25) — nets thrown at
 * any time won as fast as nets timed to the vent, so the vent did not matter. Hardcore unchanged (×1 / ×2).
 */
import { arr, mem, near, num, type BossMechanic, type Station } from './boss-kit.ts';
import type { BossState } from './bosses.ts';

export const GOLEM_VENT_SEC = 3;
/** K6: Family/Classic calm outside the vent (rock hide). */
export const GOLEM_HIDE_FAMILY = 0.25;
const stones = (b: BossState): number[] => (Array.isArray(b.m?.stones) ? (b.m!.stones as number[]) : []);

export const artelGolem: BossMechanic = {
  summary: 'Act while the core vents after the drill sweep (×2); pick up moonstones from core pulses.',
  tick(c, dt) {
    const v = num(c.b, 'vent');
    if (v > 0) mem(c.b).vent = Math.max(0, v - dt);
    const s = stones(c.b);
    for (let i = 0; i + 1 < s.length; i += 2) {
      const at = { x: s[i]!, z: s[i + 1]! };
      if (!c.live.some((p) => near(p.pos, at, 1.6))) continue;
      s.splice(i, 2);
      i -= 2;
      c.env.events.push(c.ev('station', { x: at.x, z: at.z, attack: 'moon_stone' }));
      c.b.bar = Math.max(1, c.b.bar - c.b.barMax * 0.04);
    }
  },
  afterAttack(c, a) {
    if (a.id === 'drill_sweep') {
      mem(c.b).vent = GOLEM_VENT_SEC;
      c.env.events.push(c.ev('exposed', { attack: a.id }));
    }
    if (a.id === 'core_pulse' && c.b.aim) {
      const s = arr(c.b, 'stones', stones(c.b).length);
      if (s.length < 6) s.push(Math.round(c.b.aim.x * 10) / 10, Math.round(c.b.aim.z * 10) / 10);
    }
  },
  hurt: (c, _how, amount) => amount * (num(c.b, 'vent') > 0 ? 2 : c.family ? GOLEM_HIDE_FAMILY : 1),
  stations: (b): Station[] => {
    const s = stones(b);
    const out: Station[] = [];
    for (let i = 0; i + 1 < s.length; i += 2) out.push({ kind: 'moon_stone', x: s[i]!, z: s[i + 1]!, q: 1, on: true });
    return out;
  },
};
