import { describe, expect, it } from 'vitest';
import { placeLabel, placeLabelAt } from '../shared/world/map-walk.ts';

/** W65 (S-895ddee): a label that prefers its own spot and moves only when it would cover another label. */
describe('W65 placeLabelAt', () => {
  it('keeps the spot when free, else uses placeLabel tries', () => {
    expect(placeLabelAt(100, 100, 40, 12, [])).toEqual({ x: 100, y: 100 });
    const box = { x0: 80, y0: 94, x1: 120, y1: 106 };
    expect(placeLabelAt(100, 100, 40, 12, [box], 16)).toEqual(placeLabel(100, 100, 40, 12, [box], 16)); // first free try is the same
    const at = placeLabelAt(100, 100, 40, 12, [box], 16);
    expect(at.y - 6 >= box.y1 || at.y + 6 <= box.y0 || at.x - 20 >= box.x1 || at.x + 20 <= box.x0).toBe(true);
  });

  it('W68: a crowded corner — diagonals, then the least-covered spot (never a blind fallback)', () => {
    // a wall of boxes around (100,100) except the upper-left diagonal
    const wall = [
      { x0: 60, y0: 40, x1: 140, y1: 70 },
      { x0: 60, y0: 70, x1: 140, y1: 140 },
      { x0: 140, y0: 40, x1: 200, y1: 160 },
      { x0: 0, y0: 100, x1: 60, y1: 160 },
      { x0: 60, y0: 140, x1: 140, y1: 170 },
    ];
    const at = placeLabelAt(100, 100, 40, 12, wall, 16);
    expect(at).toEqual({ x: 100 - 36, y: 84 });
    // nothing free at all: the least overlap wins (a small box beats a big one)
    const full = [{ x0: 0, y0: 0, x1: 300, y1: 300 }];
    const p = placeLabelAt(100, 100, 40, 12, full, 16);
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });
});

describe('W70 shortName / labelHits', () => {
  it('last word, capitalised; one word unchanged', async () => {
    const { shortName, labelHits } = await import('../shared/world/map-walk.ts');
    expect(shortName('Flooded Shrine')).toBe('Shrine');
    expect(shortName('Затопленное святилище')).toBe('Святилище');
    expect(shortName('Roots')).toBe('Roots');
    expect(labelHits(10, 10, 4, 4, [{ x0: 11, y0: 11, x1: 20, y1: 20 }])).toBe(true);
    expect(labelHits(0, 0, 4, 4, [{ x0: 11, y0: 11, x1: 20, y1: 20 }])).toBe(false);
  });
});

describe('W72 short village names (S-1ef1cc7)', () => {
  it('drops the word «village» only; one-word names stay', async () => {
    const { shortVillage } = await import('../shared/world/map-walk.ts');
    expect(shortVillage('Forest village')).toBe('Forest');
    expect(shortVillage('Coast village')).toBe('Coast');
    expect(shortVillage('Lakeside')).toBe('Lakeside');
    expect(shortVillage('Лесная')).toBe('Лесная');
    expect(shortVillage('Village green')).toBe('Village green');
  });
});
