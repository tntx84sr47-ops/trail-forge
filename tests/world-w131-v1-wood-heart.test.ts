/**
 * WORLD W131 V1-WOOD-HEART — the giant at each named wood's heart (client/src/render/world2/v1-woodland.ts, pure, on
 * bare column-major matrix elements): the tree nearest the densest cell grows V1_HEART.factor× about its own base
 * (position kept), plants within clearM go, bushes are never the giant, and a forest without named woods is untouched.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { V1_HEART, v1Hearts, v1WoodHearts, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const st = { seed: 131, mapId: 'moontrail', camp: { x: 0, y: 0, z: 0 }, villages: [] } as never;
const mat = (x: number, z: number, s = 1) => ({ elements: [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, 5, z, 1] });
afterEach(() => resetV1Trees(st));

describe('W131 v1 wood heart', () => {
  it('grows the tree nearest the heart, keeps it rooted, clears round it', () => {
    resetV1Trees(st);
    const trees: ReturnType<typeof mat>[] = [];
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) { noteV1Tree(-300 + x, -300 + z); trees.push(mat(-300 + x, -300 + z)); }
    const wood = v1Woodlands(st).find((w) => w.id)!;
    expect(wood).toBeTruthy();
    const bush = mat(-299, -299, 1);
    const buckets = new Map([['Tree_Oak.glb', trees], ['Bush_1.glb', [bush]]]);
    const n0 = trees.length;
    v1WoodHearts(st, buckets);
    expect(v1Hearts.length).toBe(1);
    const h = v1Hearts[0]!;
    expect(h.id).toBe(wood.id);
    expect(h.scale).toBeCloseTo(V1_HEART.factor, 5);
    const giant = trees.find((m) => m.elements[0] === V1_HEART.factor)!;
    expect(giant.elements.slice(12, 15)).toEqual([h.x, 5, h.z]); // rooted where it stood
    for (const m of trees) if (m !== giant) expect(Math.hypot(m.elements[12] - h.x, m.elements[14] - h.z)).toBeGreaterThanOrEqual(V1_HEART.clearM);
    expect(buckets.get('Bush_1.glb')!.length).toBe(Math.hypot(-299 - h.x, -299 - h.z) < V1_HEART.clearM ? 0 : 1);
    expect(trees.length).toBeLessThan(n0);
    expect(h.cleared).toBe(n0 - trees.length + (1 - buckets.get('Bush_1.glb')!.length));
  });

  it('no named wood: nothing changes', () => {
    resetV1Trees(st);
    noteV1Tree(10, 10);
    const t = [mat(10, 10)];
    v1WoodHearts(st, new Map([['Tree_Oak.glb', t]]));
    expect(v1Hearts.length).toBe(0);
    expect(t[0]!.elements[0]).toBe(1);
  });
});
