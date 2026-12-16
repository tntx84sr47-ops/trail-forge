/**
 * WORLD W132 V1-WOOD-KIND — the giant at a named wood's heart is of the wood's own kind (client/src/render/world2/
 * v1-woodland.ts, pure): a birch or pine wood grows its nearest tree of that kind; an oak wood turns its nearest tree
 * into the (never scattered) broadleaf template where it stood; no oak template loaded → W131 (any kind).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { V1_HEART, V1_HEART_KIND, V1_HEART_OAK, WOOD_NAMES, v1Hearts, v1WoodHearts, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const mat = (x: number, z: number) => ({ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 5, z, 1] });
const P = './assets/nature/PineTree_1.glb', B = './assets/nature/BirchTree_1.glb', O = `./assets/nature/${V1_HEART_OAK}`;
let st: never;
afterEach(() => { if (st) resetV1Trees(st); });

/** A 90 m wood at (-300, -300) of pines and birches on a checkerboard, for seed `seed`. */
function wood(seed: number, oak: boolean) {
  st = { seed, mapId: 'moontrail', camp: { x: 0, y: 0, z: 0 }, villages: [] } as never;
  resetV1Trees(st);
  const pines: ReturnType<typeof mat>[] = [], birches: ReturnType<typeof mat>[] = [];
  for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) {
    noteV1Tree(-300 + x, -300 + z);
    ((x + z) % 8 === 0 ? pines : birches).push(mat(-300 + x, -300 + z));
  }
  const buckets = new Map<string, ReturnType<typeof mat>[]>([[P, pines], [B, birches]]);
  if (oak) buckets.set(O, []);
  const w = v1Woodlands(st).find((x) => x.id)!;
  return { buckets, w };
}

describe('W132 v1 wood kind', () => {
  it('every wood name has a kind', () => {
    for (const [, en] of WOOD_NAMES) expect(V1_HEART_KIND[en], en).toBeInstanceOf(RegExp);
  });

  it('the giant is of the wood kind, over a range of seeds (each name its own kind)', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40 && seen.size < 3; seed++) {
      const { buckets, w } = wood(seed, true);
      const kind = V1_HEART_KIND[w.name![1]]!;
      const total = [...buckets.values()].reduce((a, m) => a + m.length, 0);
      v1WoodHearts(st, buckets);
      const h = v1Hearts.find((x) => x.id === w.id)!;
      expect(h, w.id).toBeTruthy();
      expect(kind.test(h.kind), `${w.name![1]} → ${h.kind}`).toBe(true);
      const giant = [...buckets.entries()].flatMap(([u, ms]) => ms.map((m) => [u, m] as const)).find(([, m]) => m.elements[0] === V1_HEART.factor)!;
      expect(kind.test(giant[0])).toBe(true);
      expect([giant[1].elements[12], giant[1].elements[14]]).toEqual([h.x, h.z]); // rooted where a tree stood
      expect([...buckets.values()].reduce((a, m) => a + m.length, 0)).toBe(total - h.cleared); // moved, not added
      seen.add(h.kind);
    }
    expect(seen.size).toBe(3); // oak, birch and pine giants all came up
  });

  it('no oak template loaded: an oak wood still gets its giant (any kind, as W131)', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { buckets, w } = wood(seed, false);
      if (!/CommonTree/.test(V1_HEART_KIND[w.name![1]]!.source)) continue;
      v1WoodHearts(st, buckets);
      expect(v1Hearts.find((x) => x.id === w.id)!.kind).toMatch(/PineTree|BirchTree/);
      return;
    }
    throw new Error('no oak wood in 40 seeds');
  });
});
