// CQ3-3: melee tool roles (Hardcore) — axe cleave, pick pierce, hammer stun, sickle quick; no tool out-damages the axe.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob, setMode, type MobState } from '../shared/combat/mobs.ts';
import { meleeStrike, meleeLevelMul } from '../shared/combat/strike.ts';
import { MELEE_ROLES, PLAIN_ROLE, PIERCE_MUL, CLEAVE_SHARE, meleeRoleOf } from '../shared/combat/weapon-roles.ts';
import { MELEE_TOOL, MELEE_BARE, weaponInfo } from '../shared/combat/weapon-info.ts';

function world(tool: string, family = false) {
  const g = createGame({ seed: 3 });
  const st = g.state;
  st.familyMode = family;
  st.parental.hardcoreUnlocked = !family;
  st.timeOfDay = 0.5;
  (st.hotbar as unknown as string[])[st.hotbarIndex] = tool;
  const c = ensureCombat(st);
  c.mobs = [];
  c.bosses = [];
  const env = { events: [] as GameEvent[], heightAt: g.heightAt };
  const p = st.player.position;
  /** A mob at distance d, `deg` degrees off the facing (yaw 0 = +z). */
  const mob = (id: string, d: number, deg = 0) => {
    const a = (deg * Math.PI) / 180;
    const m = spawnMob(st, id, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, env)!;
    m.mode = 'idle';
    return m;
  };
  const swing = (dmg = MELEE_TOOL[tool] ?? MELEE_BARE) => meleeStrike(st, st.activeId, p, 0, dmg, 1, env);
  return { g, st, env, mob, swing };
}
const lost = (m: MobState) => m.barMax - m.bar;

describe('CQ3-3 melee tool roles', () => {
  it('no tool out-damages the axe per second (a role is a choice, not an upgrade)', () => {
    const axe = (MELEE_TOOL.axe! * MELEE_ROLES.axe!.mul) / MELEE_ROLES.axe!.pace;
    for (const [tool, dmg] of Object.entries(MELEE_TOOL)) {
      const r = meleeRoleOf(tool);
      expect((dmg * r.mul) / r.pace, tool).toBeLessThanOrEqual(axe + 0.5);
    }
    expect(meleeRoleOf('lasso')).toBe(PLAIN_ROLE);
    expect(meleeRoleOf(null)).toBe(PLAIN_ROLE);
  });

  it('axe cleave: catches a second creature in the arc for half the hit; a pick hits only one', () => {
    const a = world('axe');
    const m1 = a.mob('touched_wolf', 1.5, 0);
    const m2 = a.mob('touched_wolf', 2.2, 30);
    a.swing();
    expect(lost(m1)).toBeCloseTo(18, 5);
    expect(lost(m2)).toBeCloseTo(18 * CLEAVE_SHARE, 5);
    const p = world('pick');
    const n1 = p.mob('touched_wolf', 1.5, 0);
    const n2 = p.mob('touched_wolf', 2.2, 20);
    p.swing();
    expect(lost(n1)).toBeCloseTo(18, 5);
    expect(lost(n2)).toBe(0);
  });

  it('pick pierce: reaches 3 m in a narrow line (the axe misses there), and ×1.5 against stone and shell', () => {
    const p = world('pick');
    const far = p.mob('touched_wolf', 2.9, 0);
    expect(p.swing()).toBe(far);
    const a = world('axe');
    a.mob('touched_wolf', 2.9, 0);
    expect(a.swing()).toBe('miss');
    const side = world('pick');
    side.mob('touched_wolf', 1.5, 45);
    expect(side.swing()).toBe('miss'); // 45° is outside the pick's 60° line
    const b = world('pick');
    const beetle = b.mob('ore_beetle', 1.5, 0);
    b.swing();
    expect(lost(beetle)).toBeCloseTo(Math.min(beetle.barMax, 18 * PIERCE_MUL), 5);
  });

  it('hammer stun: a blow on a creature winding up knocks the wind-up out (stagger + interrupt); an axe blow does not', () => {
    const h = world('hammer');
    const m = h.mob('touched_boar', 1.5, 0);
    setMode(m, 'telegraph');
    h.swing();
    expect(m.mode).toBe('stagger');
    expect(h.env.events.some((e) => e.type === 'mob' && e.name === 'interrupt')).toBe(true);
    const a = world('axe');
    const n = a.mob('touched_boar', 1.5, 0);
    setMode(n, 'telegraph');
    a.swing();
    expect(n.mode).toBe('telegraph');
  });

  it('sickle quick: swings again after 0.4 s (an axe is still on cooldown), wide 150° but short 2.4 m', () => {
    const s = world('sickle');
    s.mob('touched_wolf', 1.5, 70);
    expect(s.swing()).not.toBe('miss');
    s.st.simTime = (s.st.simTime ?? 0) + 0.41;
    expect(s.swing()).not.toBe('cooldown');
    const a = world('axe');
    a.mob('touched_wolf', 1.5, 0);
    a.swing();
    a.st.simTime = (a.st.simTime ?? 0) + 0.41;
    expect(a.swing()).toBe('cooldown');
    const far = world('sickle');
    far.mob('touched_wolf', 2.5, 0);
    expect(far.swing()).toBe('miss');
  });

  it('a broken tool (bare-hands damage) swings plain; Family never swings at anyone', () => {
    const b = world('pick');
    b.mob('touched_wolf', 2.9, 0);
    expect(b.swing(MELEE_BARE)).toBe('miss'); // plain reach 2.6 m
    const f = world('hammer', true);
    f.mob('touched_boar', 1.5, 0);
    expect(f.swing()).toBe('family');
  });

  it('the HUD chip shows each role: reach and pace per tool', () => {
    expect(weaponInfo('axe', true)).toMatchObject({ hit: 18, reach: 2.6, pace: 0.6 });
    expect(weaponInfo('pick', true)).toMatchObject({ hit: 18, reach: 3, pace: 0.6 });
    expect(weaponInfo('hammer', true)).toMatchObject({ hit: Math.round(14 * 1.17), reach: 2.4, pace: 0.7 });
    expect(weaponInfo('sickle', true)).toMatchObject({ hit: 8, reach: 2.4, pace: 0.4 });
    expect(meleeLevelMul(1)).toBe(1);
  });
});
