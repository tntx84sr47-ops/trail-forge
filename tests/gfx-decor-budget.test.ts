import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DECOR_BACK, DECOR_HIGH, DECOR_HOLD, DECOR_PRIORITY, DECOR_STEP, DecorBudget, decorHigh } from '../client/src/world/decor-budget.ts';

/** Runs the budget at 60 fps for `s` seconds with a draw count from `calls(level)`; returns the level after each second. */
function run(b: DecorBudget, from: number, s: number, calls: (level: number) => number): number[] {
  const out: number[] = [];
  for (let f = 1; f <= s * 60; f++) {
    b.tick(calls(b.level), from + f / 60);
    if (f % 60 === 0) out.push(b.level);
  }
  return out;
}

describe('GFX-43a one draw budget for the decor layers', () => {
  it('a light frame keeps every layer; a heavy one sheds one layer per DECOR_STEP, least useful first', () => {
    const b = new DecorBudget();
    expect(run(b, 0, 5, () => 90)).toEqual([17, 17, 17, 17, 17]);
    b.tick(DECOR_HIGH, 6);
    expect(b.level).toBe(16);
    expect(b.shed()).toEqual(['price-slate']);
    b.tick(DECOR_HIGH + 40, 6 + DECOR_STEP / 2); // too soon for a second shed
    expect(b.level).toBe(16);
    b.tick(DECOR_HIGH + 40, 6 + DECOR_STEP);
    expect(b.shed()).toEqual(['price-slate', 'shop-awning']);
    expect(b.allows('station-broken')).toBe(true);
    expect(b.allows('shop-awning')).toBe(false);
  });

  it('shedding stops as soon as the layers it hid have made room (each layer here costs 3 draws)', () => {
    const b = new DecorBudget();
    // A scene of 120 draws plus 17 layers × 3 = 171: it must shed until under 145 → 9 layers shed, 8 kept.
    run(b, 0, 10, (lv) => 120 + lv * 3);
    expect(b.level).toBe(8);
    expect(120 + b.level * 3).toBeLessThan(DECOR_HIGH);
    // The family's own layers are the ones kept.
    expect(DECOR_PRIORITY.slice(0, b.level)).toContain('station-broken');
    expect(DECOR_PRIORITY.slice(0, b.level)).toContain('crate-lock');
  });

  it('between the thresholds nothing changes; layers come back one per DECOR_BACK after DECOR_HOLD of calm', () => {
    const b = new DecorBudget();
    run(b, 0, 3, () => 200);
    expect(b.level).toBe(11); // 6 sheds over 3 s at one per 0.5 s
    expect(run(b, 3, 6, () => 135)).toEqual([11, 11, 11, 11, 11, 11]); // 125 < calls < 145: hold
    const back = run(b, 9, DECOR_HOLD + 3 * DECOR_BACK, () => 100);
    expect(back[DECOR_HOLD - 2]).toBe(11); // not before DECOR_HOLD s of calm
    expect(back[back.length - 1]).toBe(14); // then one every DECOR_BACK s
    run(b, 40, 60, () => 100);
    expect(b.level).toBe(DECOR_PRIORITY.length); // never above the list
  });

  it('several layers ticking in the same frame count as one tick', () => {
    const b = new DecorBudget();
    for (let i = 0; i < 17; i++) b.tick(300, 1 + i * 0.0001);
    expect(b.level).toBe(16);
  });

  it('?decorhigh moves both thresholds; nonsense keeps the default', () => {
    expect(decorHigh('?decorhigh=40')).toBe(40);
    expect(decorHigh('?decorhigh=5')).toBe(DECOR_HIGH);
    expect(decorHigh('')).toBe(DECOR_HIGH);
    const b = new DecorBudget(40);
    b.tick(41, 1);
    expect(b.level).toBe(16);
    run(b, 2, DECOR_HOLD + 2, () => 19); // low = 20
    expect(b.level).toBe(17);
    b.setHigh(DECOR_HIGH);
    b.tick(100, 20);
    expect(b.level).toBe(17);
    b.setHigh(30);
    b.tick(100, 21);
    expect(b.level).toBe(16);
  });

  it('every listed layer is on the budget and no ITEMS decor layer keeps its own 145 rule', () => {
    for (const name of DECOR_PRIORITY) {
      const src = readFileSync(`client/src/world/${name}.ts`, 'utf8');
      expect(src).toContain(`decorAllow('${name}', calls, now)`);
      expect(src).not.toMatch(/calls >= 145/);
    }
  });
});
