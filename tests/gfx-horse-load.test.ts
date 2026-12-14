import { describe, expect, it } from 'vitest';
import { BEDROLL_TOP, croupTop, HORSE_LOAD_COLS, HORSE_LOAD_H, horseLoadKey, horseLoadLayout as layout, STRAP } from '../client/src/actors/horse-load-model.ts';
import { loadPiecesFor } from '../client/src/actors/carry-load-model.ts';
import { unitWeight } from '../shared/weight.ts';

/** Goods only (the lashing straps are checked on their own). */
const horseLoadLayout = (...a: Parameters<typeof layout>) => layout(...a).filter((p) => p.color !== STRAP);

describe('GFX-12 horse load model', () => {
  it('an empty or light stash shows nothing', () => {
    expect(horseLoadLayout(undefined, false)).toEqual([]);
    expect(horseLoadLayout([], true)).toEqual([]);
    expect(horseLoadLayout([{ id: 'wood', qty: 1 }], false).length).toBe(loadPiecesFor(unitWeight('wood')));
  });

  it('logs lie across the croup behind the saddle, within the height cap', () => {
    const p = horseLoadLayout([{ id: 'wood', qty: 40 }], false);
    expect(p.length).toBeGreaterThanOrEqual(3);
    expect(p.length).toBeLessThanOrEqual(6);
    for (const q of p) {
      expect(q.shape).toBe('log');
      expect(Math.abs(Math.abs(q.ry) - Math.PI / 2)).toBeLessThan(0.1); // across the horse
      expect(q.x).toBeLessThan(-0.5); // behind the saddle (saddle cantle ~ −0.36)
      expect(q.x).toBeGreaterThan(-0.95); // not past the tail root (−1.02)
      const col = Math.abs(q.x - HORSE_LOAD_COLS[0]) < 0.05 ? 0 : 1;
      expect(q.y).toBeGreaterThan(croupTop(HORSE_LOAD_COLS[col]));
      expect(q.y).toBeLessThan(croupTop(HORSE_LOAD_COLS[col]) + HORSE_LOAD_H);
    }
  });

  it('sacks ride in pairs on both sides of the spine; gear and graded rows never show', () => {
    const p = horseLoadLayout([{ id: 'fiber', qty: 60 }, { id: 'axe', qty: 1, uid: 'u1', dur: 50 }], false);
    expect(p.length).toBeGreaterThan(1);
    expect(p.every((q) => q.shape === 'sack')).toBe(true);
    expect(p.some((q) => q.z > 0.1) && p.some((q) => q.z < -0.1)).toBe(true);
  });

  it('two kinds share the 6 pieces; worn saddlebags lift the front column over the bedroll', () => {
    const bag = [{ id: 'wood', qty: 60 }, { id: 'stone', qty: 40 }];
    const p = horseLoadLayout(bag, true);
    expect(p.length).toBeLessThanOrEqual(6);
    expect(new Set(p.map((q) => q.shape)).size).toBe(2);
    const front = p.filter((q) => Math.abs(q.x - HORSE_LOAD_COLS[0]) < 0.05);
    expect(front.length).toBeGreaterThan(0);
    for (const q of front) expect(q.y).toBeGreaterThan(BEDROLL_TOP - 0.05);
  });

  it('the key changes with the look only', () => {
    expect(horseLoadKey([{ id: 'wood', qty: 40 }], false)).toBe(horseLoadKey([{ id: 'wood', qty: 41 }], false));
    expect(horseLoadKey([{ id: 'wood', qty: 40 }], false)).not.toBe(horseLoadKey([{ id: 'wood', qty: 40 }], true));
    expect(horseLoadKey([], false)).toBe('-|');
  });

  it('each loaded column is lashed with two straps on top; no straps without goods', () => {
    expect(layout([], false)).toEqual([]);
    const all = layout([{ id: 'wood', qty: 40 }], false);
    const straps = all.filter((p) => p.color === STRAP);
    expect(straps.length).toBe(4);
    for (const s of straps) {
      const col = all.filter((p) => p.color !== STRAP && Math.abs(p.x - s.x) < 0.05);
      expect(col.length).toBeGreaterThan(0);
      expect(s.y).toBeGreaterThan(Math.max(...col.map((p) => p.y)));
    }
  });
});
