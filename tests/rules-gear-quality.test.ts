/* L3 RULES AUDIT, rule 5 (CLAUDE.md, owner): item quality - at full mastery exactly 75 % of crafts are Legendary; broken gear
   is always repairable and never deleted, downgraded or shrunk. Pins shared/quality.ts and shared/repair.ts and the real
   `repair` command (bag, worn slot, hotbar tool, at 0 durability, in every mode). */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { GRADES, GRADE_DURABILITY, craftDistribution, cumulative, masteryScore, maxDurability, repairQuote, applyWear, wearState, effectMult, rollGrade, jobRoll } from '../shared/quality.ts';
import { wear } from '../shared/repair.ts';
import type { Grade } from '../shared/quality.ts';

describe('rules: 75 % Legendary at full mastery', () => {
  it('there are five grades and Legendary is the top one', () => {
    expect(GRADES.length).toBe(5);
    expect(GRADES[4]).toBe('legendary');
  });
  it('full mastery on every dimension gives score 1; a worn workshop lowers it, never raises it', () => {
    expect(masteryScore({ profession: 1, station: 1, materials: 1, level: 1 })).toBe(1);
    expect(masteryScore({ profession: 1, station: 1, materials: 1, level: 1, condition: 0.5 })).toBeLessThan(1);
  });
  it('at mastery 1 the distribution is EXACTLY 75 % Legendary, sums to 100, nothing Standard', () => {
    const d = craftDistribution(1);
    expect(d[4]).toBe(75);
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
    expect(d[0]).toBe(0);
    expect(cumulative(d)[4]).toBeCloseTo(75, 9);
  });
  it('mastery above 1 is clamped (cannot exceed 75 %), and Legendary share only grows with mastery', () => {
    expect(craftDistribution(5)[4]).toBe(75);
    let prev = -1;
    for (let s = 0; s <= 1.0001; s += 0.05) {
      const l = craftDistribution(s)[4]!;
      expect(l).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = l;
    }
  });
  it('the dice agree: 20 000 rolls at mastery 1 land about 75 % Legendary (±2 points)', () => {
    const d = craftDistribution(1);
    let leg = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) if (rollGrade(d, jobRoll(7, `job${i}`, i)) === 4) leg++;
    expect(Math.abs((leg / N) * 100 - 75)).toBeLessThan(2);
  });
  it('a recipe cap folds Legendary DOWN into the cap, it never drops probability', () => {
    const d = craftDistribution(1, 3);
    expect(d[4]).toBe(0);
    expect(d[3]).toBe(92);
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
  });
});

describe('rules: broken gear is kept, repairable and never shrinks', () => {
  it('durability reaches 0 = broken and stays there (no negative, no deletion)', () => {
    expect(applyWear(3, 99)).toBe(0);
    expect(wearState(0, 100)).toBe('broken');
    expect(effectMult(4 as Grade, 0)).toBe(1); // no bonus, never a penalty below plain
  });
  it('wear() breaks an item with a toast and leaves the holder object in place', () => {
    const holder = { dur: 2, id: 'axe' };
    const events: never[] = [];
    wear(holder, 100, 50, 'axe', events as never);
    expect(holder.dur).toBe(0);
    expect(holder).toEqual({ dur: 0, id: 'axe' });
    expect(events.length).toBeGreaterThan(0);
  });
  it('a repair quote exists at durability 0 for every grade, in workshop and field, and is finite and positive', () => {
    for (let g = 0; g <= 4; g++) {
      for (const workshop of [true, false]) {
        const max = maxDurability(100, g as Grade, 1);
        const q = repairQuote(0, max, g as Grade, 10, workshop);
        expect(q.restore, `grade ${g} workshop ${workshop}`).toBeGreaterThan(0);
        expect(Number.isFinite(q.cost) && q.cost > 0).toBe(true);
      }
    }
  });
  it('max durability never depends on wear (repair target = the full original max)', () => {
    for (let g = 0; g <= 4; g++) expect(maxDurability(100, g as Grade, 1)).toBe(Math.round(100 * GRADE_DURABILITY[g]!));
  });

  for (const familyMode of [true, false]) {
    it(`the repair command restores a BROKEN worn item at a workbench, grade kept (${familyMode ? 'Family' : 'Classic'})`, () => {
      const g = createGame({ seed: 3 } as never);
      g.state.familyMode = familyMode;
      const pp = g.state.player.position;
      g.state.builds.push({ uid: 'wb1', id: 'workbench', mat: 'wood', x: pp.x + 1, y: pp.y, z: pp.z, rot: 0 } as never);
      g.state.inventory.push({ id: 'ranger_bag' as never, qty: 1, g: 4, dur: 80 });
      g.command({ type: 'equip', itemId: 'ranger_bag' as never });
      g.state.equipQ!.bag!.dur = 0;
      g.state.inventory = g.state.inventory.filter((r) => r.id !== ('scrap' as never) && r.id !== ('hide' as never));
      g.state.inventory.push({ id: 'scrap' as never, qty: 50 }, { id: 'hide' as never, qty: 50 });
      g.command({ type: 'repair', slot: 'bag' });
      expect(g.state.equipQ!.bag!.dur).toBe(maxDurability(100, 4, 1));
      expect(g.state.equipQ!.bag!.g).toBe(4);
      expect(g.state.equipment.bag).toBe('ranger_bag');
    });
  }

  it('a refused repair (no materials) changes nothing: the broken item is still worn, still graded', () => {
    const g = createGame({ seed: 3 } as never);
    const pp = g.state.player.position;
    g.state.builds.push({ uid: 'wb1', id: 'workbench', mat: 'wood', x: pp.x + 1, y: pp.y, z: pp.z, rot: 0 } as never);
    g.state.inventory.push({ id: 'ranger_bag' as never, qty: 1, g: 3, dur: 80 });
    g.command({ type: 'equip', itemId: 'ranger_bag' as never });
    g.state.equipQ!.bag!.dur = 0;
    g.state.inventory.find((r) => r.id === ('scrap' as never))!.qty = 0;
    g.command({ type: 'repair', slot: 'bag' });
    expect(g.state.equipQ!.bag).toMatchObject({ dur: 0, g: 3 });
    expect(g.state.equipment.bag).toBe('ranger_bag');
  });
});
