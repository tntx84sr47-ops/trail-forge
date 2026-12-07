/**
 * ITEMS I-D4b — «My storage» shows the tamed horse's saddlebag as a small container: open (near) within SADDLEBAG_REACH,
 * else only where it is; contents, kg and cap match the saddlebag rules; nothing when the bag is empty or no horse.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { storageView, SADDLEBAG_REACH } from '../shared/storage-view.ts';
import { reweighSaddlebag, saddlebagKg } from '../shared/horse-feed.ts';
import type { HorseState } from '../shared/types.ts';

function world() {
  const g = createGame({ seed: 4 });
  const s = g.state;
  const p = s.player.position;
  const h = { id: 'hz', x: p.x + 3, y: p.y, z: p.z, yaw: 0, mounted: false, tamed: true, bag: [{ id: 'plank', qty: 12 }, { id: 'rope', qty: 2 }] } as unknown as HorseState;
  s.horses = [h];
  reweighSaddlebag(h);
  return { g, s, h };
}

describe('I-D4b saddlebag in My storage', () => {
  it('near horse: open container with contents, kg and cap', () => {
    const { s, h } = world();
    const b = storageView(s, s.activeId).saddlebag!;
    expect(b.near).toBe(true);
    expect(b.dist).toBe(3);
    expect(b.items).toEqual([{ item: 'plank', qty: 12 }, { item: 'rope', qty: 2 }]);
    expect(b.kg).toBe(saddlebagKg(h));
    expect(b.capKg).toBeGreaterThan(0);
  });

  it('far horse: shown, not open; empty bag / no horse: no row', () => {
    const { s, h } = world();
    h.x = s.player.position.x + SADDLEBAG_REACH + 20;
    expect(storageView(s, s.activeId).saddlebag).toMatchObject({ near: false });
    h.bag = [];
    expect(storageView(s, s.activeId).saddlebag).toBeUndefined();
    s.horses = [];
    expect(storageView(s, s.activeId).saddlebag).toBeUndefined();
  });

  it('Take all through the real command empties the saddlebag into the bag, nothing lost', () => {
    const { g, s, h } = world();
    const before = s.inventory.filter((r) => r.id === 'plank').reduce((a, r) => a + r.qty, 0);
    for (const x of storageView(s, s.activeId).saddlebag!.items) g.command({ type: 'horseBagTake', item: x.item, qty: x.qty } as never);
    expect(h.bag ?? []).toEqual([]);
    expect(s.inventory.filter((r) => r.id === 'plank').reduce((a, r) => a + r.qty, 0)).toBe(before + 12);
    expect(storageView(s, s.activeId).saddlebag).toBeUndefined();
  });
});
