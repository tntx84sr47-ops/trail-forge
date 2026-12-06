// CQ2-d: the White Elk is a grounded calm encounter and no longer plays like the Dark Deer (CQ2B-GROUNDED §4).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { BOSS_DEFS, spawnBoss, tickBosses, type BossState } from '../shared/combat/bosses.ts';
import { tickMobs } from '../shared/combat/mobs.ts';
import { ELK_HESITATE, ELK_STARTLE_SEC } from '../shared/combat/boss-white-elk.ts';

type E = { events: GameEvent[]; heightAt: (x: number, z: number) => number };
function setup(family: boolean) {
  const g = createGame({ seed: 7 });
  g.state.familyMode = family;
  g.state.parental.hardcoreUnlocked = !family;
  g.state.timeOfDay = 0.5;
  const e: E = { events: [], heightAt: g.heightAt };
  const p = g.state.player.position;
  const b = spawnBoss(g.state, 'boss_white_elk', p.x + 12, p.z, e, 0)!;
  return { g, e, b };
}
const put = (g: Game, at: { x: number; z: number }) => Object.assign(g.state.player.position, { x: at.x, z: at.z });
const run = (g: Game, e: E, sec: number) => {
  for (let i = 0; i < sec * 20; i++) {
    tickMobs(g.state, 0.05, e);
    tickBosses(g.state, 0.05, e);
  }
};
const calmOf = (b: BossState) => b.barMax - b.bar;

describe('CQ2-d White Elk: grounded, no moon', () => {
  it('its attacks are antler sweep, stamp and bugle; the Dark Deer keeps moon_call', () => {
    expect(BOSS_DEFS.boss_white_elk!.attacks.map((a) => a.id)).toEqual(['antler_sweep', 'stamp', 'bugle']);
    expect(BOSS_DEFS.boss_dark_deer!.attacks.map((a) => a.id)).toContain('moon_call');
    expect(BOSS_DEFS.boss_white_elk!.attacks.some((a) => a.id.includes('moon'))).toBe(false);
  });

  for (const family of [true, false]) {
    it(`${family ? 'Family' : 'Hardcore'}: a still, crouching member calms it; a sprinter startles it and the calm stops for ${ELK_STARTLE_SEC} s`, () => {
      const { g, e, b } = setup(family);
      g.state.player.crouching = true;
      put(g, { x: b.x + 4, z: b.z });
      const c0 = calmOf(b);
      run(g, e, 2);
      expect(calmOf(b)).toBeGreaterThan(c0);
      // sprint past it: startled
      g.state.player.crouching = false;
      g.state.player.sprinting = true;
      put(g, { x: b.x + 6, z: b.z });
      e.events.length = 0;
      run(g, e, 0.2);
      expect(e.events.some((x) => x.type === 'boss' && x.name === 'startle')).toBe(true);
      // crouch again at once: no calm while it settles
      g.state.player.sprinting = false;
      g.state.player.crouching = true;
      put(g, { x: b.x + 4, z: b.z });
      const c1 = calmOf(b);
      run(g, e, ELK_STARTLE_SEC - 0.5);
      expect(calmOf(b)).toBe(c1);
      run(g, e, 2.5);
      expect(calmOf(b)).toBeGreaterThan(c1);
    });
  }

  it('hesitates when everyone is crouching: it closes in slower than when someone stands', () => {
    const gap = (crouch: boolean) => {
      const { g, e, b } = setup(false);
      g.state.player.crouching = crouch;
      const p = g.state.player.position;
      put(g, { x: b.x + 14, z: b.z });
      const d0 = Math.hypot(b.x - p.x, b.z - p.z);
      run(g, e, 1.5);
      return d0 - Math.hypot(b.x - p.x, b.z - p.z);
    };
    const upright = gap(false);
    const still = gap(true);
    expect(upright).toBeGreaterThan(0);
    expect(still).toBeLessThan(upright * (ELK_HESITATE + 0.15));
  });

  it('Family: still never loses health; the fight ends calmed', () => {
    const { g, e, b } = setup(true);
    g.state.player.crouching = true;
    const hp0 = g.state.vitals.hp;
    for (let k = 0; k < 400 && b.mode !== 'calmed'; k++) {
      put(g, { x: b.x + 4, z: b.z });
      run(g, e, 1);
      if (b.mode === 'phase') run(g, e, 2.1);
    }
    expect(b.mode).toBe('calmed');
    expect(g.state.vitals.hp).toBe(hp0);
  });
});
