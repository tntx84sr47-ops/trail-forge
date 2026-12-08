import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { dryVillageCentre } from '../shared/villages/seed.ts';

/** WORLD W21 (P0 S-0bb4166): a new v1 world never seeds Lakeside under the lake. */
describe('W21 Lakeside on dry ground in new v1 worlds', () => {
  const wetSpots = (seed: number, mapId: 'moontrail' | 'florida') => {
    const g = createGame({ seed, mapId, worldV: 1 });
    const c = createHeightContext(seed, mapId, 1);
    const v = g.state.villages.find((x) => x.id === 'lakeside')!;
    const spots = [v.center, ...v.buildings.map((b) => ({ x: b.x, z: b.z }))];
    return {
      v,
      wet: spots.filter((p) => Math.hypot(p.x - c.lake.x, p.z - c.lake.z) < c.lakeRadius && c.heightAt(p.x, p.z) < c.waterLevel).length,
      c,
    };
  };

  it('seed 7 (was 2.8 m under the water): centre and every seed building are dry, the pier still reaches it', () => {
    const { v, wet, c } = wetSpots(7, 'moontrail');
    expect(wet).toBe(0);
    expect(c.heightAt(v.center.x, v.center.z)).toBeGreaterThan(c.waterLevel);
    // still a lakeside village: within ~35 m of the shore (disc edge 92 m)
    expect(Math.hypot(v.center.x - c.lake.x, v.center.z - c.lake.z)).toBeLessThan(130);
  });

  it('every flooded seed of 1–60 on both maps is fixed; worlds that were dry keep their exact place', () => {
    for (const mapId of ['moontrail', 'florida'] as const) {
      for (let seed = 1; seed <= 60; seed++) {
        const c = createHeightContext(seed, mapId, 1);
        const cx = c.lake.x - 75;
        const cz = c.lake.z + 8;
        const { v, wet } = wetSpots(seed, mapId);
        expect(wet, `${mapId}:${seed}`).toBe(0);
        const moved = Math.hypot(v.center.x - cx, v.center.z - cz);
        const flooded = [{ dx: 0, dz: 0 }, ...v.buildings.map((b) => ({ dx: b.x - v.center.x, dz: b.z - v.center.z }))].some(
          (p) => Math.hypot(cx + p.dx - c.lake.x, cz + p.dz - c.lake.z) < c.lakeRadius && c.heightAt(cx + p.dx, cz + p.dz) < c.waterLevel,
        );
        if (!flooded) expect(moved, `${mapId}:${seed} must not move`).toBe(0);
      }
    }
  });

  it('the default seed 42 world is unchanged, and v2 is never touched', () => {
    const c = createHeightContext(42, 'moontrail', 1);
    const v = createGame({ seed: 42, worldV: 1 }).state.villages.find((x) => x.id === 'lakeside')!;
    expect([v.center.x, v.center.z]).toEqual([c.lake.x - 75, c.lake.z + 8]);
    const c7 = createHeightContext(7, 'moontrail', 1);
    expect(dryVillageCentre(c7.lake.x - 75, c7.lake.z + 8, c7.lake, c7.heightAt, { level: c7.waterLevel, radius: c7.lakeRadius })).not.toEqual({
      x: c7.lake.x - 75,
      z: c7.lake.z + 8,
    });
    const v2a = createGame({ seed: 7, worldV: 2 }).state.villages.find((x) => x.id === 'lakeside')!;
    const v2b = createGame({ seed: 7, worldV: 2 }).state.villages.find((x) => x.id === 'lakeside')!;
    expect(v2a.center).toEqual(v2b.center);
  });

  it('a saved world keeps its villages where the save has them (no re-seed on load)', async () => {
    const { serializeState, deserializeSave, applySaveBlob } = await import('../shared/save.ts');
    const g = createGame({ seed: 7, worldV: 1 });
    const v = g.state.villages.find((x) => x.id === 'lakeside')!;
    v.center.x = -999; // as if an older build had put it elsewhere
    const blob = deserializeSave(serializeState(g.state))!;
    const g2 = createGame({ seed: 7, worldV: 1 });
    applySaveBlob(g2.state, blob);
    expect(g2.state.villages.find((x) => x.id === 'lakeside')!.center.x).toBe(-999);
  });
});
