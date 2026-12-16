import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { buildAtTap, buildCardText, buildsKey, drawPlayerBuilds, mapArrow, mapBuilds, nearestWorn, wornBuilds } from '../client/src/ui/panels/map-buildings.ts';
import type { PlacedBuild } from '../shared/types.ts';

/** A canvas stand-in that records the fill colour of every filled shape, in order. */
function fakeCtx() {
  const fills: string[] = [];
  const ctx: Record<string, unknown> = { fills, fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, lineJoin: '' };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'arc', 'stroke', 'setLineDash']) ctx[m] = () => {};
  ctx.fill = () => fills.push(String(ctx.fillStyle));
  return ctx as unknown as CanvasRenderingContext2D & { fills: string[] };
}
const piece = (uid: string, id: string, x: number, z: number, extra: Partial<PlacedBuild> = {}): PlacedBuild =>
  ({ uid, id, mat: 'wood', x, y: 0, z, rot: 0, ...extra }) as PlacedBuild;

/** WORLD MAP-REAL-18: the family's own builds as real footprints on the ×4 close-up map. */
describe('MAP-REAL-18 player builds on the close-up map', () => {
  const list = [
    piece('r', 'roof', 0, 0),
    piece('f', 'foundation', 0, 0, { mat: 'stone' }),
    piece('w', 'wall', 0, -1, { hp: 20 }),
    piece('c', 'campfire', 6, 0),
    piece('v', 'wall', 50, 0, { stage: 'done' } as never), // a village piece: drawn by drawBuildings, not here
    piece('far', 'tent', 900, 900),
  ];
  const X = (x: number) => 100 + x * 2;
  const Z = (z: number) => 100 + z * 2;

  it('draws floors first and roofs last, at real size, skipping village pieces and what is off the map', () => {
    expect(mapBuilds(list).map((b) => b.uid)).toEqual(['r', 'f', 'w', 'c', 'far']);
    const ctx = fakeCtx();
    const hits = drawPlayerBuilds(ctx, list, X, Z, 2, 200);
    expect(hits.map((h) => h.uid)).toEqual(['f', 'c', 'w', 'r']);
    expect(ctx.fills[0]).toBe('#a29d90'); // stone foundation
    expect(ctx.fills.at(-1)).toBe('#8a4a2a'); // wooden roof on top
    expect(hits.find((h) => h.uid === 'f')!.r).toBe(6); // a 2 m square at 2 px/m is still a finger-sized target
  });

  it('a tap picks the small piece inside the house; the card tells name, material and state', () => {
    const hits = drawPlayerBuilds(fakeCtx(), list, X, Z, 2, 200);
    expect(buildAtTap(hits, 112, 100)!.uid).toBe('c');
    expect(buildAtTap(hits, 180, 180)).toBeNull();
    const tr = (k: string) => ({ 'bld.wall': 'Wall', 'mat.wood': 'Wood', 'bld.foundation': 'Foundation', 'mat.stone': 'Stone' })[k] ?? k;
    expect(buildCardText(list[2]!, tr, 'needs repair')).toBe('Wall · Wood · 20% · needs repair');
    expect(buildCardText(list[1]!, tr, 'needs repair')).toBe('Foundation · Stone · 100%');
  });

  it('the cache key changes when a piece is built or wears past the repair line, not on a scratch', () => {
    const st = createGame({ seed: 42 } as never).state;
    const k0 = buildsKey(st.builds);
    st.builds.push(piece('n', 'foundation', 3, 4));
    const k1 = buildsKey(st.builds);
    expect(k1).not.toBe(k0);
    st.builds.at(-1)!.hp = 90;
    expect(buildsKey(st.builds)).toBe(k1);
    st.builds.at(-1)!.hp = 10;
    expect(buildsKey(st.builds)).not.toBe(k1);
    console.log('builds in a new game', mapBuilds(st.builds).length);
  });

  it('MAP-REAL-19: the card says how far and which way; worn pieces are listed for the red rings', () => {
    expect([mapArrow(0, -5), mapArrow(5, -5), mapArrow(5, 0), mapArrow(0, 5), mapArrow(-5, 0), mapArrow(-4, -4)]).toEqual(['↑', '↗', '→', '↓', '←', '↖']);
    const tr = (k: string) => ({ 'bld.wall': 'Wall', 'mat.wood': 'Wood' })[k] ?? k;
    expect(buildCardText(list[2]!, tr, 'needs repair', { x: 10, z: -1 })).toBe('Wall · Wood · 20% · needs repair · 10 m ←');
    expect(buildCardText(list[2]!, tr, 'needs repair', { x: 0.5, z: -1 })).toBe('Wall · Wood · 20% · needs repair'); // right beside it
    expect(wornBuilds(list).map((b) => b.uid)).toEqual(['w']);
  });

  it('MAP-REAL-20: the HUD minimap draw leaves the map numbers alone', async () => {
    const { mapBuildsStats } = await import('../client/src/ui/panels/map-buildings.ts');
    drawPlayerBuilds(fakeCtx(), list, X, Z, 2, 200);
    const before = { ...mapBuildsStats };
    const hits = drawPlayerBuilds(fakeCtx(), list.slice(0, 2), X, Z, 1, 400, false);
    expect(hits.length).toBe(2);
    expect(mapBuildsStats).toEqual(before);
  });

  it('MAP-REAL-21: the repair chip aims at the nearest worn piece in range', () => {
    const two = [...list, piece('w2', 'wall', 30, 0, { hp: 10 })];
    expect(nearestWorn(two, { x: 0, z: 0 })!.uid).toBe('w');
    expect(nearestWorn(two, { x: 28, z: 0 })!.uid).toBe('w2');
    expect(nearestWorn(two, { x: 200, z: 0 }, 100)).toBeNull();
  });
});
