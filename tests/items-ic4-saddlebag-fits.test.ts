/**
 * ITEMS I-C4 — the PC "whole stack" move into the saddlebag (Shift+click / drag) carries exactly what the real
 * horseBagPut accepts: the plain stack cut to the weight left (player kg table, pack-saddle caps), nothing when the slots
 * are full or the item is a trade pack. Sending that amount through the game succeeds; one more is refused.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { saddlebagCaps } from '../shared/horse-tack.ts';
import { saddlebagFits, saddlebagKg } from '../shared/horse-feed.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { unitWeight } from '../shared/weight.ts';
import type { InvStack } from '../shared/types.ts';

function withHorse() {
  const g = createGame({ seed: 4 });
  g.tick(0.1);
  const s = g.state;
  const h = s.horses[0]! as (typeof s.horses)[number] & { bag?: InvStack[]; tack?: Record<string, InvStack | undefined> };
  Object.assign(h, { tamed: true, summoned: true, x: s.player.position.x + 1, z: s.player.position.z + 1, bag: [], bagWeight: 0 });
  s.inventory = [];
  return { g, s, h };
}
const bagQty = (h: { bag?: InvStack[] }, id: string) => itemQty(h.bag ?? [], id as never);

describe('I-C4 saddlebag whole-stack move', () => {
  it('a light stack moves whole; a heavy one is cut to the weight left, and the game accepts exactly that', () => {
    const { g, s, h } = withHorse();
    addItem(s.inventory, 'fiber' as never, 12);
    addItem(s.inventory, 'stone' as never, 400);
    expect(saddlebagFits(s, 'fiber')).toBe(12);
    g.command({ type: 'horseBagPut', item: 'fiber', qty: saddlebagFits(s, 'fiber') } as never);
    expect(bagQty(h, 'fiber')).toBe(12);
    const n = saddlebagFits(s, 'stone');
    const cap = saddlebagCaps(h).kg;
    expect(n).toBe(Math.floor((cap + 0.01 - saddlebagKg(h)) / unitWeight('stone')));
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(400);
    g.command({ type: 'horseBagPut', item: 'stone', qty: n } as never);
    expect(bagQty(h, 'stone')).toBe(n);
    expect(saddlebagFits(s, 'stone')).toBe(0);
    g.command({ type: 'horseBagPut', item: 'stone', qty: 1 } as never); // one more: refused, nothing lost
    expect(bagQty(h, 'stone')).toBe(n);
    expect(itemQty(s.inventory, 'stone' as never) + bagQty(h, 'stone')).toBe(400);
  });

  it('a working pack saddle raises what fits; full slots and trade packs give 0', () => {
    const { s, h } = withHorse();
    addItem(s.inventory, 'stone' as never, 400);
    const plain = saddlebagFits(s, 'stone');
    h.tack = { pack: { id: 'pack_saddle' as never, qty: 1, uid: 'ic4_ps', g: 0, dur: 100 } };
    expect(saddlebagFits(s, 'stone')).toBeGreaterThan(plain);
    h.tack = {};
    h.bag = Array.from({ length: saddlebagCaps(h).slots }, (_, i) => ({ id: (['wood', 'fiber', 'hide', 'meat', 'scrap', 'plank', 'seed_fiber', 'bandage', 'water_skin'] as const)[i % 9] as never, qty: 1 }));
    expect(saddlebagFits(s, 'stone')).toBe(0);
    addItem(s.inventory, 'trade_pack' as never, 1);
    h.bag = [];
    expect(saddlebagFits(s, 'trade_pack')).toBe(0);
  });
});
