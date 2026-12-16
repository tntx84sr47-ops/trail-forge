/**
 * WORLD W128 V1-WOODS-FOUND — the arrival memory the family map reads (client/src/render/world2/v1-woodland.ts, pure):
 * a wood is unknown until marked, marking it once bumps the version the map base cache keys on (so the map redraws
 * with the ✓), marking it again changes nothing, and each world keeps its own list. `?woodsfound=0` switch: on by default.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { markV1WoodKnown, v1WoodKnown, v1WoodsFoundOn, v1WoodsKnownVersion } from '../client/src/render/world2/v1-woodland.ts';

const g = globalThis as { localStorage?: unknown };
afterEach(() => {
  delete g.localStorage;
});

describe('W128 v1 woods found', () => {
  it('marks a wood once per world and bumps the map version only on the first mark', () => {
    const m = new Map<string, string>();
    g.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const v0 = v1WoodsKnownVersion();
    expect(v1WoodKnown(7, 'wood:Oak Wood')).toBe(false);
    markV1WoodKnown(7, 'wood:Oak Wood');
    expect(v1WoodKnown(7, 'wood:Oak Wood')).toBe(true);
    expect(v1WoodsKnownVersion()).toBe(v0 + 1);
    markV1WoodKnown(7, 'wood:Oak Wood');
    expect(v1WoodsKnownVersion()).toBe(v0 + 1);
    expect(v1WoodKnown(8, 'wood:Oak Wood')).toBe(false);
    expect(v1WoodKnown(7, 'wood:Owl Grove')).toBe(false);
  });

  it('a full or broken storage neither throws nor bumps', () => {
    g.localStorage = { getItem: () => 'not json', setItem: () => { throw new Error('full'); } };
    const v0 = v1WoodsKnownVersion();
    expect(() => markV1WoodKnown(7, 'wood:Oak Wood')).not.toThrow();
    expect(v1WoodKnown(7, 'wood:Oak Wood')).toBe(false);
    expect(v1WoodsKnownVersion()).toBe(v0);
  });

  it('the found view is on by default', () => {
    expect(v1WoodsFoundOn()).toBe(true);
  });
});
