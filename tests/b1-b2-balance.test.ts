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

// PROGRESSION-2 (owner, coord/inbox-claude.md "OWNER — PROGRESSION-2 v2"): no level ceiling, convex XP cost, diminishing stats.
// Audited from the old linear B2 suite: HP parity at 30 kept (390); other pre-30 values changed by design; no refill on level-up.
describe('B2 level growth (PROGRESSION-2)', () => {
  it('level 5 maxima come from levelPower (m = (L-1)/(L-1+26))', () => {
    const st = levelStats(5);
    expect(st.maxHp).toBeCloseTo(100 + 550 * (4 / 30), 9);
    expect(st.maxStamina).toBeCloseTo(100 + 400 * (4 / 30), 9);
    expect(st.maxLp).toBeCloseTo(st.maxStamina, 9);
  });
  it('per-level bonuses: diminishing, no ceiling, HP parity at 30', () => {
    const a = levelStats(2);
    expect(a.regenMul).toBeCloseTo(1 + 1.4 / 46, 9);
    expect(a.decayMul).toBeCloseTo(1 - 0.65 / 46, 9);
    expect(levelStats(1).bagSlots).toBe(BALANCE.bagSlotsBase);
    expect(levelStats(3).bagSlots).toBe(BALANCE.bagSlotsBase + 1);
    expect(levelStats(5).bagSlots).toBe(BALANCE.bagSlotsBase + 2);
    expect(levelStats(99).maxHp).toBeGreaterThan(levelStats(30).maxHp);
    expect(levelStats(30).maxHp).toBe(390);
    expect(levelStats(1_000_000).maxHp).toBeLessThan(650);
  });
  it('gaining XP raises maxima without a free full heal, emits the level-up event with actual deltas; save/load keeps level and maxima', () => {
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
    const l2 = levelStats(2);
    expect([v.maxHp, v.maxStamina, g.state.labor.max]).toEqual([l2.maxHp, l2.maxStamina, l2.maxLp]);
    expect(v.hp).toBeLessThan(l2.maxHp); // no refill exploit: current HP keeps its value plus the growth of the maximum
    const ev = g.drainEvents().find((e) => e.type === 'toast' && e.key === 'toast.level_up') as { args: Record<string, number> };
    expect(ev.args.level).toBe(2);
    expect(ev.args.hp).toBeCloseTo(l2.maxHp - 100, 2);

    v.level = 5;
    v.maxHp = 1;
    const blob = deserializeSave(serializeState(g.state))!;
    const g2 = createGame({ seed: 4 });
    applySaveBlob(g2.state, blob);
    expect(g2.state.vitals.level).toBe(5);
    const l5 = levelStats(5);
    expect([g2.state.vitals.maxHp, g2.state.vitals.maxStamina, g2.state.labor.max]).toEqual([l5.maxHp, l5.maxStamina, l5.maxLp]);
  });
  it('no level ceiling: a level-30 character keeps levelling', () => {
    const g = createGame({ seed: 4 });
    g.state.vitals.level = 30;
    g.state.vitals.xp = 0;
    g.state.vitals.xpToNext = 982;
    const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    tree.hp = tree.maxHp = 100000;
    g.state.player.position.x = tree.x;
    g.state.player.position.z = tree.z;
    g.state.hotbar = ['axe', null, null, null, null, null];
    g.state.hotbarIndex = 0;
    g.state.vitals.xp = 981;
    for (let i = 0; i < 200 && g.state.vitals.level < 31; i++) {
      g.command({ type: 'action' });
      g.tick(0.05);
    }
    expect(g.state.vitals.level).toBe(31);
  });
});
