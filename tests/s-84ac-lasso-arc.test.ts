// S-84accb6: the calm arc for the lasso — around the centre dot, for the creature a lasso throw would catch.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { spawnMob, hitMobAt } from '../shared/combat/mobs.ts';
import { forwardOf } from '../shared/math.ts';
import { LASSO_AHEAD, LASSO_R, lassoTargetId } from '../shared/combat/aim-target.ts';
import { lassoCalm } from '../client/src/combat/aim-calm.ts';

function world(family: boolean, ahead: number) {
  const g = createGame({ seed: 5 });
  const st = g.state;
  st.familyMode = family;
  st.parental.hardcoreUnlocked = !family;
  if (st.combat) st.combat.mobs.length = 0;
  if (st.combat) st.combat.bosses = [];
  const env = { events: [], heightAt: g.heightAt };
  const p = st.player.position;
  const f = forwardOf(st.player.yaw);
  const m = spawnMob(st, 'touched_boar', p.x + f.x * ahead, p.z + f.z * ahead, env as never)!;
  m.y = p.y;
  if (!st.hotbar.includes('lasso')) st.hotbar[0] = 'lasso';
  st.hotbarIndex = st.hotbar.indexOf('lasso');
  return { st, m, env };
}

describe('S-84accb6 lasso calm arc', () => {
  it('targets exactly what the lasso throw would catch (same reach as create-game: 5 m ahead, radius 5)', () => {
    expect([LASSO_AHEAD, LASSO_R]).toEqual([5, 5]);
    for (const d of [0.5, 3, 6, 9.5, 10.5, 14]) {
      const { st, m, env } = world(true, d);
      const p = st.player.position;
      const f = forwardOf(st.player.yaw);
      const id = lassoTargetId(st);
      const hit = hitMobAt(st, p.x + f.x * 5, p.y + 0.6, p.z + f.z * 5, 'lasso', env as never, 5);
      expect(id, `at ${d} m`).toBe(hit ? `mob:${m.uid}` : null);
    }
  });

  it('Family: the arc fills as the caught creature calms; none before the first hit or once it is calmed', () => {
    const { st, m } = world(true, 4);
    expect(lassoCalm(st)).toBe(0);
    m.bar = m.barMax * 0.25;
    expect(lassoCalm(st)).toBeCloseTo(0.75, 5);
    m.bar = 0;
    m.mode = 'calmed';
    expect(lassoCalm(st)).toBe(0);
  });

  it('no arc in Hardcore or with another tool in hand', () => {
    const h = world(false, 4);
    h.m.bar = h.m.barMax / 2;
    expect(lassoCalm(h.st)).toBe(0);
    const f = world(true, 4);
    f.m.bar = f.m.barMax / 2;
    f.st.hotbar[f.st.hotbarIndex] = 'axe' as never;
    expect(lassoTargetId(f.st)).toBeNull();
    expect(lassoCalm(f.st)).toBe(0);
  });
});
