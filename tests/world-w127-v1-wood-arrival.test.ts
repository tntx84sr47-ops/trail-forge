/**
 * WORLD W127 V1-WOOD-ARRIVAL — the region card's v1 woods (client/src/render/world2/v1-woodland.ts, pure): the named
 * wood a point stands in (null on open ground, a clump or an unnamed wood), its card in the region card's shape (RU/EN
 * name and line), and the per-device arrival memory, which is a safe no-op without a browser.
 */
import { describe, expect, it } from 'vitest';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { WOOD_LINES, WOOD_NAMES, markV1WoodKnown, v1WoodCard, v1WoodHere, v1WoodKnown, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const st = { seed: 42, mapId: 'moontrail', camp: { x: 0, y: 0, z: 0 }, villages: [] } as never;
const grove = (cx: number, cz: number, m: number) => {
  for (let x = -m / 2; x <= m / 2; x += 4) for (let z = -m / 2; z <= m / 2; z += 4) noteV1Tree(cx + x, cz + z);
};

describe('W127 v1 wood arrival', () => {
  it('the named wood under a point, its card, nothing on open ground or in a small clump', () => {
    resetV1Trees(st);
    grove(-300, -300, 90);
    noteV1Tree(300, 300); noteV1Tree(304, 302); // a lone pair, not a wood
    v1Woodlands(st);
    const w = v1WoodHere(st, -300, -300)!;
    expect(w).not.toBeNull();
    expect(w.id).toMatch(/^wood:/);
    expect(v1WoodHere(st, 0, 0)).toBeNull();
    expect(v1WoodHere(st, 300, 300)).toBeNull();
    expect(v1WoodHere(st, 5000, 5000)).toBeNull();
    const c = v1WoodCard(st, w.id)!;
    const i = WOOD_NAMES.findIndex((n) => n[1] === c.name.en);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(c.name.ru).toBe(WOOD_NAMES[i]![0]);
    expect([c.ru, c.en]).toEqual([...WOOD_LINES[i]!]);
    expect(v1WoodCard(st, 'wood:Nowhere')).toBeNull();
    resetV1Trees(st);
    expect(v1WoodHere(st, -300, -300)).toBeNull();
  });

  it('every name has its RU/EN line', () => {
    expect(WOOD_LINES.length).toBe(WOOD_NAMES.length);
    for (const [ru, en] of WOOD_LINES) {
      expect(ru).toMatch(/^[А-Яа-яЁё ,]+$/);
      expect(en).toMatch(/^[A-Za-z ,]+$/);
    }
  });

  it('arrival memory is a safe no-op without a browser', () => {
    expect(() => markV1WoodKnown(42, 'wood:Old Wood')).not.toThrow();
    expect(v1WoodKnown(42, 'wood:Old Wood')).toBe(false);
  });
});
