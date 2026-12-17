import { describe, expect, it } from 'vitest';
import type { PlacedBuild } from '../shared/types.ts';
import { BUILDABLES } from '../shared/data.ts';
import { BOARDS_MAX, FRESH_MAX, FRESH_RGB, FRESH_S, FreshTracker, freshBoards, freshRgb, mendValue, OLD_RGB } from '../client/src/world/repair-fresh-model.ts';

const piece = (uid: string, id: string, extra: Record<string, unknown> = {}) =>
  ({ uid, id, mat: 'wood', x: 0, y: 0, z: 0, rot: 0, ...extra }) as unknown as PlacedBuild;

describe('GFX-42c a fresh repair shows, then weathers in', () => {
  it('tracks a bench by its station durability and a wooden plain piece by hp; not stone, frames or village models', () => {
    expect(mendValue(piece('a', 'workbench', { sdur: 30 }))).toBe(30);
    expect(mendValue(piece('a', 'wall', { hp: 50 }))).toBe(50);
    expect(mendValue(piece('a', 'wall', { mat: 'stone', hp: 50 }))).toBeNull();
    expect(mendValue(piece('a', 'wall', { stage: 'frame' }))).toBeNull();
    expect(mendValue(piece('a', 'wall', { native: true }))).toBeNull();
    expect(mendValue(piece('a', 'campfire'))).toBeNull();
  });

  it('a rise between frames is a repair; first sight, wear and a new build are not; it weathers out after FRESH_S', () => {
    const t = new FreshTracker();
    const bench = piece('wb', 'workbench', { sdur: 0 });
    const wall = piece('w1', 'wall', { hp: 20 });
    expect(t.update([bench, wall], 0)).toBe(false); // first sight
    bench.sdur = 0;
    (wall as { hp?: number }).hp = 10; // more damage
    expect(t.update([bench, wall], 1)).toBe(false);
    bench.sdur = 100; // repairItem {build}
    expect(t.update([bench, wall, piece('w2', 'wall', { hp: 5 })], 2)).toBe(true);
    expect(t.fresh(2)).toEqual([{ uid: 'wb', age: 0 }]);
    (wall as { hp?: number }).hp = 80; // buildRepair
    t.update([bench, wall], 3);
    expect(t.fresh(3 + FRESH_S / 2).map((f) => f.uid)).toEqual(['w1', 'wb']);
    expect(t.fresh(3 + FRESH_S / 2)[0]!.age).toBeCloseTo(0.5, 5);
    expect(t.update([bench, wall], 2 + FRESH_S)).toBe(true); // the bench has weathered in
    expect(t.fresh(2 + FRESH_S).map((f) => f.uid)).toEqual(['w1']);
    expect(t.update([bench], 4)).toBe(true); // the wall is gone
    expect(t.at.size).toBe(0);
  });

  it('keeps the newest FRESH_MAX; the colour runs from fresh pine to old wood', () => {
    const t = new FreshTracker();
    const list = Array.from({ length: FRESH_MAX + 2 }, (_, i) => piece(`b${i}`, 'workbench', { sdur: 0 }));
    t.update(list, 0);
    list.forEach((b, i) => { b.sdur = 50; t.update(list, 1 + i); });
    const f = t.fresh(20);
    expect(f).toHaveLength(FRESH_MAX);
    expect(f[0]!.uid).toBe(`b${FRESH_MAX + 1}`);
    expect(freshRgb(0)).toEqual([...FRESH_RGB]);
    freshRgb(1).forEach((c, i) => expect(c).toBeCloseTo(OLD_RGB[i]!, 6));
    expect(freshRgb(0.5)[0]).toBeLessThan((FRESH_RGB[0] + OLD_RGB[0]) / 2); // most of the change early
  });

  it('boards lie on the bench top and on both faces of a wall, within the piece', () => {
    const [w, h] = BUILDABLES.find((x) => x.id === 'workbench')!.size as [number, number, number];
    const top = freshBoards(piece('wb', 'workbench'));
    expect(top).toHaveLength(2);
    for (const b of top) { expect(b.y - b.sy / 2).toBeCloseTo(h, 2); expect(b.sx).toBeLessThan(w); }
    const [ww, , wd] = BUILDABLES.find((x) => x.id === 'wall')!.size as [number, number, number];
    const wall = freshBoards(piece('w', 'wall'));
    expect(wall).toHaveLength(BOARDS_MAX);
    expect(wall.filter((b) => b.z > 0)).toHaveLength(2);
    for (const b of wall) { expect(Math.abs(b.z)).toBeGreaterThan(wd / 2); expect(Math.abs(b.x) + b.sx / 2).toBeLessThan(ww / 2); }
  });
});
