import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { boardKey, boardSpots, sheetAt, BOARD, SHEETS_MAX } from '../client/src/world/order-board-model.ts';
import { tagColor } from '../client/src/world/hub-crates-model.ts';

const vil = (id: string, x: number, types: string[]) => ({ id, center: { x, z: 0 }, radius: 20, buildings: types.map((type, i) => ({ id: `${id}-${type}`, type, x: x + i * 8, z: 0, rot: 0 })) });
const world = (orders: unknown[]) => ({ villages: [vil('meadow', 0, ['hearth', 'hall']), vil('ridge', 400, ['warehouse', 'hearth'])], market: { wo: { seq: 5, orders } } }) as unknown as GameState;
const wo = (id: string, v: string, item: string, qty: number, filled = 0, by = 'p1') => ({ id, by, v, item, qty, filled, g: 0, pay: 5, esc: 5 * (qty - filled), t: 0, exp: 999 });

describe('GFX-33 work orders on the village notice board', () => {
  it('open orders by village at its hall (else hearth); filled ones come down; share and poster colour', () => {
    const st = world([wo('W1', 'meadow', 'wood', 20, 5), wo('W2', 'meadow', 'axe', 2, 0, 'p2'), wo('W3', 'meadow', 'stone', 4, 4), wo('W4', 'ridge', 'plank', 10)]);
    const s = boardSpots(st);
    const m = s.find((x) => x.v === 'meadow')!;
    expect(m.type).toBe('hall');
    expect(m.sheets.map((x) => [x.id, x.share, x.sample])).toEqual([['W1', 0.25, true], ['W2', 0, false]]);
    expect(m.sheets[1].color).toBe(tagColor('p2'));
    expect(s.find((x) => x.v === 'ridge')!.type).toBe('hearth');
    expect(boardSpots(st, { x: 0, z: 0, r: 50 }).map((x) => x.v)).toEqual(['meadow']);
    expect(boardSpots(world([]))).toEqual([]);
  });

  it('at most SHEETS_MAX sheets; one row up to three, then two rows, all inside the board', () => {
    const many = Array.from({ length: 8 }, (_, i) => wo(`W${i}`, 'meadow', 'wood', 10));
    expect(boardSpots(world(many))[0].sheets.length).toBe(SHEETS_MAX);
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const ps = Array.from({ length: n }, (_, k) => sheetAt(k, n));
      expect(new Set(ps.map((p) => `${p.x.toFixed(2)}:${p.row}`)).size).toBe(n);
      for (const p of ps) expect(Math.abs(p.x) + 0.22).toBeLessThanOrEqual(BOARD.w / 2);
      expect(Math.max(...ps.map((p) => p.row))).toBe(n > 3 ? 1 : 0);
    }
  });

  it('the key follows deliveries (in tenths) and sheets, not the pay', () => {
    const k = (o: unknown[]) => boardKey(boardSpots(world(o)));
    expect(k([wo('W1', 'meadow', 'wood', 20, 5)])).not.toBe(k([wo('W1', 'meadow', 'wood', 20, 10)]));
    expect(k([wo('W1', 'meadow', 'wood', 20, 5)])).toBe(k([{ ...wo('W1', 'meadow', 'wood', 20, 5), pay: 99 }]));
  });
});
