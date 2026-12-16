/**
 * WORLD W126 V1-MAP-WOODLAND — the family map's woods (client/src/render/world2/v1-woodland.ts, pure): none before
 * the forest stands; planted groves join into woods, clumps drop out; the biggest woods away from the camp and the
 * villages get unique RU/EN names, the same for the same world; the woods follow a newly placed forest.
 */
import { describe, expect, it } from 'vitest';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { V1_WOODLAND, WOOD_NAMES, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const world = (seed: number) => ({ seed, mapId: 'moontrail', camp: { x: 0, y: 0, z: 0 }, villages: [{ id: 'v1', center: { x: 400, y: 0, z: 0 }, radius: 40 }] }) as never;

/** A square grove of side `m` m, a tree every 4 m. */
function grove(cx: number, cz: number, m: number): void {
  for (let x = -m / 2; x <= m / 2; x += 4) for (let z = -m / 2; z <= m / 2; z += 4) noteV1Tree(cx + x, cz + z);
}

describe('W126 v1 woodland', () => {
  it('no woods before the forest stands', () => {
    const st = world(42);
    resetV1Trees(st);
    expect(v1Woodlands(st)).toEqual([]);
  });

  it('groves become woods, a clump does not; names go to the big woods away from camp and villages', () => {
    const st = world(42);
    resetV1Trees(st);
    grove(-300, -300, 90); // big
    grove(250, -320, 70); // middle
    grove(-320, 260, 60); // middle
    grove(10, 10, 80); // big, but on the camp: no name
    grove(410, 10, 70); // in the village: no name
    noteV1Tree(600, 600); noteV1Tree(603, 600); // a clump of two
    const w = v1Woodlands(st);
    expect(w.length).toBe(5);
    for (let i = 1; i < w.length; i++) expect(w[i - 1]!.cells.length).toBeGreaterThanOrEqual(w[i]!.cells.length);
    for (const x of w) expect(x.cells.length).toBeGreaterThanOrEqual(V1_WOODLAND.minCells);
    const named = w.filter((x) => x.name);
    expect(named.length).toBe(3);
    for (const x of named) {
      expect(Math.hypot(x.x, x.z)).toBeGreaterThanOrEqual(V1_WOODLAND.nameCampM);
      expect(Math.hypot(x.x - 400, x.z)).toBeGreaterThanOrEqual(40 + V1_WOODLAND.nameVillageM);
      expect(WOOD_NAMES).toContain(x.name);
    }
    expect(new Set(named.map((x) => x.name![1])).size).toBe(named.length);
    // the same world names its woods the same; another world may differ but stays unique
    const again = v1Woodlands(st).map((x) => x.name);
    expect(again).toEqual(w.map((x) => x.name));
    resetV1Trees(st);
    expect(v1Woodlands(st)).toEqual([]);
  });

  it('every name has both RU and EN', () => {
    for (const [ru, en] of WOOD_NAMES) {
      expect(ru).toMatch(/^[А-Яа-яЁё ]+$/);
      expect(en).toMatch(/^[A-Za-z ]+$/);
    }
    expect(new Set(WOOD_NAMES.map((n) => n[1])).size).toBe(WOOD_NAMES.length);
  });
});
