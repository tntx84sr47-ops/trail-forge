/* B1 K5 — balance pinned by the simulator (tests/b1-balance-sim.ts; tables in docs/B1-BALANCE.md).
   Family (= Classic rules): never health, never items, always finishable, not trivial. Hardcore: meaningful at the
   chapter level, fair (a level-1 solo player still finishes every chapter boss with retries), no one-shots late. */
import { describe, it, expect } from 'vitest';
import { BOSS_DEFS, partyBarMul } from '../shared/combat/bosses.ts';
import { simBoss, simMob, SPAWNABLE_BOSSES, SIM_MOBS } from './b1-balance-sim.ts';

const FIGHTERS = SPAWNABLE_BOSSES.filter((id) => BOSS_DEFS[id]!.attacks.length > 0);
/** Bosses with a fixed number of catches / offers (Captain Soot: 3 nets, Hermit Crab: 3 shells): short by design. */
const FIXED_COUNT = new Set(['boss_captain_soot', 'boss_hermit_crab']);
const CHAPTER = SPAWNABLE_BOSSES.filter((id) => FIGHTERS.includes(id) && BOSS_DEFS[id]!.quest);

describe('B1 K5: Family (and Classic) — a child alone at level 1, aiming worse and rarely dodging', () => {
  it.each(SPAWNABLE_BOSSES)('%s: finished within 4 min, no health or item lost; fighting bosses take at least 15 s', (id) => {
    const r = simBoss(id, { mode: 'family', level: 1, members: 1, aim: 0.5, dodge: 0.2, cap: 900 });
    expect(r.finished, JSON.stringify(r)).toBe(true);
    expect(r.seconds).toBeLessThanOrEqual(240);
    expect(r.hpLost).toBe(0);
    expect(r.itemsLost).toBe(0);
    expect(r.knockouts).toBe(0);
    if (FIGHTERS.includes(id) && !FIXED_COUNT.has(id)) expect(r.seconds).toBeGreaterThanOrEqual(15);
  });

  it('three members finish every boss within 2 min, faster than one', () => {
    for (const id of SPAWNABLE_BOSSES) {
      const solo = simBoss(id, { mode: 'family', level: 1, members: 1 });
      const trio = simBoss(id, { mode: 'family', level: 1, members: 3 });
      expect(trio.finished, id).toBe(true);
      expect(trio.seconds, id).toBeLessThanOrEqual(120);
      expect(trio.seconds, id).toBeLessThanOrEqual(solo.seconds);
    }
  });

  it.each(SIM_MOBS)('mob %s: calmed within 60 s by a child, nobody hurt', (id) => {
    const r = simMob(id, { mode: 'family', level: 1, members: 1, aim: 0.5, dodge: 0.2 });
    expect(r.finished).toBe(true);
    expect(r.seconds).toBeLessThanOrEqual(60);
    expect(r.hpLost).toBe(0);
  });
});

describe('B1 K5: Hardcore — meaningful but fair', () => {
  it.each(FIGHTERS)('%s: two adults at level 5 need 20–120 s and at most one knock-out', (id) => {
    const r = simBoss(id, { mode: 'hardcore', level: 5, members: 2, dodge: 0.5 });
    expect(r.finished, JSON.stringify(r)).toBe(true);
    expect(r.seconds).toBeGreaterThanOrEqual(20);
    expect(r.seconds).toBeLessThanOrEqual(120);
    expect(r.knockouts).toBeLessThanOrEqual(1);
  });

  it.each(CHAPTER)('%s: a level-1 player alone still finishes (retries allowed) within 10 min', (id) => {
    const r = simBoss(id, { mode: 'hardcore', level: 1, members: 1, dodge: 0.5, cap: 900 });
    expect(r.finished, JSON.stringify(r)).toBe(true);
    expect(r.seconds).toBeLessThanOrEqual(600);
  });

  it('dodging pays: without dodging the same fight costs more health', () => {
    const a = simBoss('boss_tinnik', { mode: 'hardcore', level: 5, members: 1, dodge: 0 });
    const b = simBoss('boss_tinnik', { mode: 'hardcore', level: 5, members: 1, dodge: 0.9 });
    expect(a.hpLost).toBeGreaterThan(b.hpLost * 2);
  });

  it.each(FIGHTERS)('%s: no one-shot fights late — level 150 alone still needs 15 s or more', (id) => {
    const r = simBoss(id, { mode: 'hardcore', level: 150, members: 1 });
    expect(r.finished).toBe(true);
    expect(r.seconds).toBeGreaterThanOrEqual(15);
  });

  it.each(SIM_MOBS)('mob %s: a level-1 player alone wins with at most one knock-out', (id) => {
    const r = simMob(id, { mode: 'hardcore', level: 1, members: 1, dodge: 0.5 });
    expect(r.finished).toBe(true);
    expect(r.knockouts).toBeLessThanOrEqual(1);
  });
});

describe('B1 K5: party scaling', () => {
  it('the boss bar grows +50 % per extra member present at spawn (1 / 2 / 3 → ×1 / ×1.5 / ×2)', () => {
    expect([1, 2, 3].map(partyBarMul)).toEqual([1, 1.5, 2]);
  });
});
