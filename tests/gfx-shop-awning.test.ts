import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { awningKey, awningPieces, openStalls, AWNING } from '../client/src/world/shop-awning-model.ts';
import { tagColor } from '../client/src/world/hub-crates-model.ts';

const crate = (uid: string, extra: Record<string, unknown> = {}) => ({ uid, id: 'crate', x: 10, y: 2, z: 5, rot: 0.5, owner: 'p1', ...extra });
const world = (builds: unknown[]) => ({ builds }) as unknown as GameState;
const shop = { name: 'Anna', prices: {}, till: 0, sold: 0, acc: {}, t: 0 };

describe('GFX-31 an open stall looks like a shop', () => {
  it('only finished crates open for business, with their tier and the owner colour; near filter', () => {
    const st = world([
      crate('a', { shop }),
      crate('b'),
      crate('c', { shop, stage: 'frame' }),
      crate('d', { shop, shopLvl: 2, owner: 'p2', x: 200 }),
      { uid: 'e', id: 'campfire', x: 0, y: 0, z: 0, rot: 0, shop },
    ]);
    const all = openStalls(st);
    expect(all.map((s) => [s.uid, s.tier])).toEqual([['a', 0], ['d', 2]]);
    expect(all[0].color).toBe(tagColor('p1'));
    expect(openStalls(st, { x: 10, z: 5, r: 30 }).map((s) => s.uid)).toEqual(['a']);
  });

  it('tiers: lean-to on 2 poles → 4 poles, stripes and a sign → wider with pennants; the canvas slopes down to the front', () => {
    const count = (t: number, k: string) => awningPieces(t).filter((p) => p.kind === k).length;
    expect([0, 1, 2].map((t) => count(t, 'post'))).toEqual([2, 4, 4]);
    expect([0, 1, 2].map((t) => count(t, 'stripe'))).toEqual([0, 3, 5]);
    expect([0, 1, 2].map((t) => count(t, 'board'))).toEqual([0, 1, 1]);
    expect([0, 1, 2].map((t) => count(t, 'flag'))).toEqual([0, 0, 7]);
    for (let t = 1; t < AWNING.length; t++) expect(AWNING[t].w).toBeGreaterThan(AWNING[t - 1].w);
    for (const t of [0, 1, 2]) {
      const c = awningPieces(t).find((p) => p.kind === 'canvas')!;
      expect(c.rx).toBeGreaterThan(0); // +rx tips the +z (front) edge down
      expect(c.y - Math.sin(c.rx!) * (c.d / 2)).toBeGreaterThan(1.6); // the low front edge is still above a child's head
      const posts = awningPieces(t).filter((p) => p.kind === 'post');
      for (const p of posts) expect(Math.abs(p.x)).toBeGreaterThan(0.5); // clear of the 0.9 m crate
    }
    expect(awningPieces(9)).toEqual(awningPieces(2));
  });

  it('the key follows the tier, the colour and the place', () => {
    const a = openStalls(world([crate('a', { shop })]));
    const b = openStalls(world([crate('a', { shop, shopLvl: 1 })]));
    const c = openStalls(world([crate('a', { shop, owner: 'zz9' })]));
    expect(awningKey(a)).not.toBe(awningKey(b));
    if (tagColor('zz9') !== tagColor('p1')) expect(awningKey(a)).not.toBe(awningKey(c));
    expect(awningKey(a)).toBe(awningKey(openStalls(world([crate('a', { shop: { ...shop, till: 50 } })]))));
  });
});
