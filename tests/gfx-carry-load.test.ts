import { describe, expect, it } from 'vitest';
import { LOAD_TOP, loadKey, loadKinds, loadLayout, loadPiecesFor, MAX_LOAD_PIECES } from '../client/src/actors/carry-load-model.ts';

describe('GFX-9 load on the back (model)', () => {
  it('pieces follow the kg on a log curve: none under 4 kg, capped at 6', () => {
    expect([0, 3.9, 4, 10, 40, 400].map(loadPiecesFor)).toEqual([0, 0, 1, 3, 6, 6]);
    for (let kg = 4; kg < 200; kg++) expect(loadPiecesFor(kg + 1)).toBeGreaterThanOrEqual(loadPiecesFor(kg));
  });

  it('ranks plain goods by weight; tools, gear and graded rows never show', () => {
    const inv = [
      { id: 'wood', qty: 20 }, // 16 kg
      { id: 'brick', qty: 10 }, // 20 kg
      { id: 'fiber', qty: 30 }, // 3 kg
      { id: 'axe', qty: 1, g: 2, dur: 40 },
      { id: 'ingot', qty: 5, uid: 'x' },
    ];
    expect(loadKinds(inv).map(([id]) => id)).toEqual(['brick', 'wood', 'fiber']);
    expect(loadLayout([{ id: 'axe', qty: 1, g: 1, dur: 10 }], true)).toEqual([]);
    expect(loadLayout([{ id: 'fiber', qty: 30 }], true)).toEqual([]); // 3 kg: nothing to see
  });

  it('heaviest kind at the bottom, second on top; behind the pack with a bag, on the back without', () => {
    const p = loadLayout([{ id: 'wood', qty: 60 }, { id: 'vegetables', qty: 20 }], true);
    expect(p.length).toBeLessThanOrEqual(MAX_LOAD_PIECES);
    expect(p.length).toBeGreaterThanOrEqual(5);
    expect(p[0]!.shape).toBe('log');
    expect(p[p.length - 1]!.shape).toBe('sack');
    for (let i = 1; i < p.length; i++) expect(p[i]!.y).toBeGreaterThanOrEqual(p[i - 1]!.y - 1e-9);
    expect(Math.max(...p.map((x) => x.y))).toBeLessThan(LOAD_TOP); // stops at the shoulders (torso space)
    for (const x of p) expect(x.z).toBeLessThan(-0.45);
    for (const x of loadLayout([{ id: 'wood', qty: 60 }], false)) {
      expect(x.z).toBeGreaterThan(-0.35);
      expect(x.z).toBeLessThan(-0.25);
    }
  });

  it('key changes only when the bundle changes', () => {
    expect(loadKey([{ id: 'wood', qty: 50 }], true)).toBe(loadKey([{ id: 'wood', qty: 70 }], true));
    expect(loadKey([{ id: 'wood', qty: 5 }], true)).not.toBe(loadKey([{ id: 'wood', qty: 15 }], true));
    expect(loadKey([{ id: 'wood', qty: 50 }], true)).not.toBe(loadKey([{ id: 'wood', qty: 50 }], false));
  });
});
