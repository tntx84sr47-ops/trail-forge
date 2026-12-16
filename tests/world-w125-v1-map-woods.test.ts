/**
 * WORLD W125 V1-MAP-WOODS — the family map's woods from the planted v1 trees (client/src/render/world2/
 * v1-countryside-env.ts v1WoodsSeenAt, pure): null before the forest stands or for another world (the map then shows
 * the woods field), 0 for a lone tree or open meadow, 1 inside a grove, and the trees version changes with the forest.
 */
import { describe, expect, it } from 'vitest';
import { V1_COUNTRY, noteV1Tree, resetV1Trees, v1TreesVersion, v1WoodsSeenAt } from '../client/src/render/world2/v1-countryside-env.ts';

describe('W125 v1 map woods', () => {
  it('null until a forest of this world is placed', () => {
    const st = { seed: 42, mapId: 'moontrail' };
    resetV1Trees(st);
    expect(v1WoodsSeenAt(st, 0, 0)).toBeNull();
    noteV1Tree(0, 0);
    expect(v1WoodsSeenAt(st, 0, 0)).not.toBeNull();
    expect(v1WoodsSeenAt({ seed: 7, mapId: 'moontrail' }, 0, 0)).toBeNull();
    resetV1Trees(st);
  });

  it('a lone tree is not a wood; a grove is; open ground is not', () => {
    const st = { seed: 42, mapId: 'moontrail' };
    resetV1Trees(st);
    noteV1Tree(300, 300);
    expect(v1WoodsSeenAt(st, 300, 300)).toBe(0);
    const v0 = v1TreesVersion();
    for (let i = 0; i < 20; i++) noteV1Tree(100 + (i % 5) * 4, 100 + Math.floor(i / 5) * 4);
    expect(v1TreesVersion()).not.toBe(v0);
    expect(v1WoodsSeenAt(st, 108, 106)).toBe(1);
    expect(v1WoodsSeenAt(st, 108 + V1_COUNTRY.mapR + 20, 106)).toBe(0);
    const edge = v1WoodsSeenAt(st, 100 - V1_COUNTRY.mapR + 3, 106)!;
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(1);
    resetV1Trees(st);
  });
});
