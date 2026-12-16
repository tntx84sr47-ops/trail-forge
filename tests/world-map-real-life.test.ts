import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { cargoIcons, drawCaravans, drawPeople, mapLifeStats } from '../client/src/ui/panels/map-life.ts';

function fakeCtx() {
  const texts: string[] = [];
  const ctx: Record<string, unknown> = { texts, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '' };
  for (const m of ['save', 'restore', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'arc', 'ellipse', 'stroke', 'setLineDash', 'fill', 'translate', 'rotate', 'rect', 'roundRect']) ctx[m] = () => {};
  ctx.fillText = (t: string) => texts.push(t);
  return ctx as unknown as CanvasRenderingContext2D & { texts: string[] };
}

/** WORLD MAP-REAL-24: caravans and village people on the map (map-life.ts has no three import). */
describe('MAP-REAL-24 living map', () => {
  it('a caravan shows its two biggest loads; one off the map is skipped', () => {
    expect(cargoIcons({ wood: 5, food: 12, stone: 1 })).toBe('🍞🪵');
    expect(cargoIcons({})).toBe('');
    const ctx = fakeCtx();
    const villages = [{ id: 'a', center: { x: 0, z: 0 } }, { id: 'b', center: { x: 100, z: 0 } }];
    const n = drawCaravans(ctx, [
      { id: 'c1', toId: 'b', x: 50, z: 0, yaw: Math.PI / 2, horse: true, cargo: { wood: 8 } },
      { id: 'c2', toId: 'a', x: 5000, z: 0, yaw: 0, cargo: { food: 3 } },
    ], villages, (x) => x + 10, (z) => z + 10, 200);
    expect(n).toBe(1);
    expect(ctx.texts).toEqual(['🪵']);
    expect(mapLifeStats.cargo).toBe('🪵');
  });

  it('people: builders and workers are counted, fights and hostiles are never drawn', () => {
    const n = drawPeople(fakeCtx(), [
      { id: '1', x: 1, z: 1, yaw: 0, anim: 'build' },
      { id: '2', x: 2, z: 1, yaw: 0, anim: 'work', cargo: { resource: 'wood', amount: 2 } },
      { id: '3', x: 3, z: 1, yaw: 0, anim: 'fight' },
      { id: '4', x: 4, z: 1, yaw: 0, anim: 'walk', hostile: true },
      { id: '5', x: 5, z: 1, yaw: 0, anim: 'idle' },
    ], (x) => x * 10, (z) => z * 10, 10, 200, 0);
    expect(n).toBe(3);
    expect(mapLifeStats).toMatchObject({ people: 3, builders: 1, workers: 1 });
  });

  it('a new world has village people to draw; the shapes match the game state', () => {
    const st = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never).state;
    expect(Array.isArray(st.caravans)).toBe(true);
    const n = drawPeople(fakeCtx(), st.npcs, (x) => x + 1e4, (z) => z + 1e4, 1, 2e4, 0); // the whole world on one page
    console.log('MAP-REAL-24 npcs', st.npcs.length, 'drawn', n, 'caravans', st.caravans.length);
    expect(n).toBeGreaterThan(0);
  });
});
