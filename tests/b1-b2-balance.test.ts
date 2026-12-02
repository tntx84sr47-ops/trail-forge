import { describe, it, expect } from 'vitest';
import { createGame, serializeState, deserializeSave, applySaveBlob, levelStats, BALANCE } from '../shared/index.ts';

function sprintDrain(level: number): number {
  const g = createGame({ seed: 3 });
  g.state.vitals.level = level;
  g.state.vitals.stamina = 100;
  g.state.vitals.maxStamina = 400;
  g.command({ type: 'move', x: 0, z: 1, sprint: true });
  const before = g.state.vitals.stamina;
  g.tick(0.05);
  const dt = 0.05;
  return (before - g.state.vitals.stamina) / dt;
}

describe('B1 stamina costs -30%', () => {
  it('sprint drains 12.6/s (was 18)', () => {
    expect(BALANCE.stamina.sprintPerSec).toBeCloseTo(18 * 0.7, 6);
    expect(sprintDrain(1)).toBeCloseTo(12.6, 1);
  });
  it('swim, hunger, thirst and one-off costs are exactly 70% of the old values', () => {
    const s = BALANCE.stamina;
    expect(s.swimPerSec).toBeCloseTo(4 * 0.7, 6);
    expect(s.hungerPerSec).toBeCloseTo(2 * 0.7, 6);
    expect(s.thirstPerSec).toBeCloseTo(3 * 0.7, 6);
    expect(s.talkOrInteract).toBeCloseTo(5 * 0.7, 6);
    expect(s.gather).toBeCloseTo(4 * 0.7, 6);
    expect(s.heavy).toBeCloseTo(8 * 0.7, 6);
  });
  it('regeneration is unchanged at level 1', () => {
    expect(BALANCE.regen.staminaMoving).toBe(8);
    expect(BALANCE.regen.staminaIdle).toBe(16);
    expect(levelStats(1).regenMul).toBe(1);
  });
});

describe('B2 level growth', () => {
  it('level 5: maxHp = maxStamina = LP = 140', () => {
    const st = levelStats(5);
    expect([st.maxHp, st.maxStamina, st.maxLp]).toEqual([140, 140, 140]);
  });
  it('per-level bonuses and cap at 30', () => {
    const a = levelStats(2);
    expect(a.regenMul).toBeCloseTo(1.03, 6);
    expect(a.decayMul).toBeCloseTo(0.98, 6);
    expect(a.gatherBonus).toBeCloseTo(0.02, 6);
    expect(levelStats(1).bagSlots).toBe(BALANCE.bagSlotsBase);
    expect(levelStats(3).bagSlots).toBe(BALANCE.bagSlotsBase + 1);
    expect(levelStats(5).bagSlots).toBe(BALANCE.bagSlotsBase + 2);
    expect(levelStats(99)).toEqual(levelStats(30));
    expect(levelStats(30).maxHp).toBe(390);
  });
  it('gaining XP raises maxima, refills, emits the level-up window event; save/load keeps level and maxima', () => {
    const g = createGame({ seed: 4 });
    const v = g.state.vitals;
    v.xp = v.xpToNext - 1;
    v.hp = 10;
    g.state.labor.points = 3;
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    g.state.player.position.x = tree.x;
    g.state.player.position.z = tree.z;
    g.state.hotbar = ['axe', null, null, null, null, null];
    g.state.hotbarIndex = 0;
    for (let i = 0; i < 1200 && v.level < 2; i++) {
      g.command({ type: 'action' });
      g.tick(0.05);
    }
    expect(v.level).toBe(2);
    expect([v.maxHp, v.maxStamina, g.state.labor.max]).toEqual([110, 110, 110]);
    expect(v.hp).toBe(110);
    expect(g.state.labor.points).toBe(110);
    const ev = g.drainEvents().find((e) => e.type === 'toast' && e.key === 'toast.level_up') as { args: Record<string, number> };
    expect(ev.args).toMatchObject({ level: 2, hp: 10, sta: 10, lp: 10 });

    v.level = 5;
    v.maxHp = 1;
    const blob = deserializeSave(serializeState(g.state))!;
    const g2 = createGame({ seed: 4 });
    applySaveBlob(g2.state, blob);
    expect(g2.state.vitals.level).toBe(5);
    expect([g2.state.vitals.maxHp, g2.state.vitals.maxStamina, g2.state.labor.max]).toEqual([140, 140, 140]);
  });
  it('level never exceeds 30', () => {
    const g = createGame({ seed: 4 });
    g.state.vitals.level = 30;
    g.state.vitals.xp = 9999;
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    g.state.player.position.x = tree.x;
    g.state.player.position.z = tree.z;
    g.state.hotbar = ['axe', null, null, null, null, null];
    g.state.hotbarIndex = 0;
    for (let i = 0; i < 200 && g.state.vitals.level < 30; i++) {
      g.command({ type: 'action' });
      g.tick(0.05);
    }
    expect(g.state.vitals.level).toBe(30);
  });
});
