/**
 * WORLD W129 V1-WOOD-FRAME — the wood the family map's default view frames (client/src/render/world2/v1-woodland.ts,
 * pure): the named wood nearest the camp that this device has not reached yet; the next one once it is found; none
 * when all are found or before the forest stands.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { markV1WoodKnown, v1WoodToFind, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const st = { seed: 129, mapId: 'moontrail', camp: { x: 0, y: 0, z: 0 }, villages: [] } as never;
const grove = (cx: number, cz: number, m: number) => {
  for (let x = -m / 2; x <= m / 2; x += 4) for (let z = -m / 2; z <= m / 2; z += 4) noteV1Tree(cx + x, cz + z);
};
const g = globalThis as { localStorage?: unknown };
afterEach(() => {
  delete g.localStorage;
  resetV1Trees(st);
});

describe('W129 v1 wood frame', () => {
  it('frames the nearest wood still to find, then the next, then none', () => {
    const m = new Map<string, string>();
    g.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    resetV1Trees(st);
    expect(v1WoodToFind(st)).toBeNull(); // no forest yet
    grove(-250, -250, 90);
    grove(450, 450, 90);
    const named = v1Woodlands(st).filter((w) => w.id);
    expect(named.length).toBe(2);
    const near = named.reduce((a, b) => (Math.hypot(a.x, a.z) < Math.hypot(b.x, b.z) ? a : b));
    const far = named.find((w) => w !== near)!;
    const a = v1WoodToFind(st)!;
    expect(a.id).toBe(near.id);
    expect(a.r).toBeGreaterThan(0);
    markV1WoodKnown(129, near.id);
    expect(v1WoodToFind(st)!.id).toBe(far.id);
    markV1WoodKnown(129, far.id);
    expect(v1WoodToFind(st)).toBeNull();
  });
});
