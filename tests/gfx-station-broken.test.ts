import { describe, expect, it } from 'vitest';
import type { PlacedBuild } from '../shared/types.ts';
import { BUILDABLES } from '../shared/data.ts';
import { BROKEN_MAX, brokenKey, brokenLook, brokenNear, isBrokenStation, SPLINTERS } from '../client/src/world/station-broken-model.ts';

const bench = (uid: string, sdur: number | undefined, extra: Record<string, unknown> = {}) =>
  ({ uid, id: 'workbench', mat: 'wood', x: 0, y: 0, z: 0, rot: 0, ...(sdur === undefined ? {} : { sdur }), ...extra }) as unknown as PlacedBuild;

describe('GFX-42b a broken workbench says so', () => {
  it('only a finished player bench worn to 0 counts as broken', () => {
    expect(isBrokenStation(bench('a', 0))).toBe(true);
    expect(isBrokenStation(bench('a', 1))).toBe(false);
    expect(isBrokenStation(bench('a', undefined))).toBe(false); // a new bench
    expect(isBrokenStation(bench('a', 0, { stage: 'frame' }))).toBe(false);
    expect(isBrokenStation(bench('a', 0, { native: true }))).toBe(false);
    expect(isBrokenStation({ ...bench('a', 0), id: 'crate' } as PlacedBuild)).toBe(false);
  });

  it('the nearest broken benches within range, at most BROKEN_MAX; the key follows the set', () => {
    const list = Array.from({ length: BROKEN_MAX + 3 }, (_, i) => bench(`b${i}`, 0, { x: i * 2 }));
    const near = brokenNear([...list, bench('ok', 40, { x: 0.5 })], { x: 0, z: 0 }, 20);
    expect(near).toHaveLength(BROKEN_MAX);
    expect(near[0]!.uid).toBe('b0');
    expect(near.some((b) => b.uid === 'ok')).toBe(false);
    expect(brokenNear(list, { x: 100, z: 0 }, 20)).toEqual([]);
    expect(brokenKey(near)).not.toBe(brokenKey(near.slice(1)));
  });

  it('the tag hangs off the top front edge; the board leans on the front legs and the splinters lie before the bench', () => {
    const b = bench('wb-look', 0);
    const [w, h, d] = BUILDABLES.find((x) => x.id === 'workbench')!.size as [number, number, number];
    const look = brokenLook(b)!;
    expect(look).toEqual(brokenLook(bench('wb-look', 0, { x: 9 }))); // stable per uid, local to the bench
    expect(look.tag.y).toBeCloseTo(h, 5);
    expect(look.tag.z).toBeGreaterThan(d / 2);
    expect(Math.abs(look.tag.x)).toBeLessThan(w / 2);
    expect(look.wood).toHaveLength(SPLINTERS);
    const board = look.wood[0]!;
    // Its foot on the ground in front of the legs, its top edge against them, below the slab.
    const footY = board.y - (Math.sin(board.rx) * board.sz) / 2, topY = board.y + (Math.sin(board.rx) * board.sz) / 2;
    expect(footY).toBeCloseTo(0, 5);
    expect(topY).toBeLessThan(h * 0.76);
    expect(board.z - (Math.cos(board.rx) * board.sz) / 2).toBeGreaterThan(d * 0.4);
    for (const s of look.wood.slice(1)) {
      expect(s.y).toBeLessThan(0.05);
      expect(s.z).toBeGreaterThan(d / 2);
    }
  });
});
