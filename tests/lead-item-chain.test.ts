import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { addItem } from '../shared/inventory.ts';
import { itemChain, chainRows, USED_MAX } from '../shared/item-chain.ts';

// LEAD G-2: chain viewer read model.
const fresh = () => { const g = createGame({ seed: 7 }); g.state.inventory.length = 0; return g; };

describe('item chain (G-2)', () => {
  it('plank: made from wood at the sawmill, used in other recipes', () => {
    const g = fresh();
    addItem(g.state.inventory, 'wood', 1);
    const c = itemChain(g.state, 'plank');
    expect(c.makes?.recipeId).toBe('craft_plank');
    expect(c.makes?.inputs.map((i) => [i.id, i.qty, i.have])).toEqual([['wood', 1, 1]]);
    expect(c.shops.map((s) => s.site)).toContain('sawmill');
    expect(c.usedIn.length).toBeGreaterThan(0);
    expect(c.usedIn.length).toBeLessThanOrEqual(USED_MAX);
  });
  it('a raw item has no maker and still lists what it is for', () => {
    const c = itemChain(fresh().state, 'wood');
    expect(c.makes).toBeNull();
    expect(c.usedIn.some((u) => u.output === 'plank')).toBe(true);
  });
  it('shows the tree two levels down (rope ← fiber) and never loops', () => {
    const g = fresh();
    const c = itemChain(g.state, 'sling');
    const rows = chainRows(c);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.depth <= 2)).toBe(true);
    expect(rows.some((r) => r.node.id === 'fiber' || r.node.id === 'rope')).toBe(true);
  });
  it('reads only: the bag is unchanged', () => {
    const g = fresh();
    addItem(g.state.inventory, 'fiber', 3);
    const before = JSON.stringify(g.state.inventory);
    itemChain(g.state, 'rope');
    expect(JSON.stringify(g.state.inventory)).toBe(before);
  });
  it('every item in the catalogue yields a card without throwing', () => {
    const g = fresh();
    const ids = ['wood', 'plank', 'rope', 'leather', 'bread', 'flour', 'ingot', 'sling'];
    for (const id of ids) expect(() => itemChain(g.state, id)).not.toThrow();
  });
});
