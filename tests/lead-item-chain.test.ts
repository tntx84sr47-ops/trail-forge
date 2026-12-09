import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { RECIPES } from '../shared/data.ts';
import { madeFrom, usedFor, USED_FOR_MAX } from '../shared/item-chain.ts';
import { recipeOutputId } from '../shared/craft.ts';

const st = () => createGame({ seed: 3 } as never).state;

describe('G-2 item chain read model', () => {
  it('plank is made from wood and goes into other recipes; nothing is invented', () => {
    const s = st();
    const m = madeFrom(s, 'plank');
    expect(m.length).toBeGreaterThan(0);
    expect(m[0]!.cost.wood).toBeGreaterThan(0);
    const u = usedFor(s, 'plank');
    expect(u.length).toBeGreaterThan(0);
    expect(u.length).toBeLessThanOrEqual(USED_FOR_MAX);
    for (const row of u) {
      const r = RECIPES.find((x) => x.id === row.recipeId)!;
      expect((r.cost as Record<string, number>).plank).toBe(row.need);
      expect(recipeOutputId(r)).toBe(row.output);
    }
  });
  it('rows are distinct results, cheapest need first; an unknown item has no chain', () => {
    const s = st();
    const u = usedFor(s, 'wood');
    expect(new Set(u.map((x) => x.output)).size).toBe(u.length);
    expect(u.map((x) => x.need)).toEqual([...u.map((x) => x.need)].sort((a, b) => a - b));
    expect(madeFrom(s, 'no_such_item')).toEqual([]);
    expect(usedFor(s, 'no_such_item')).toEqual([]);
  });
});
