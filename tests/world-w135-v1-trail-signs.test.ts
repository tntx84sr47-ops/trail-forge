/**
 * WORLD W135 V1-TRAIL-SIGNS — a signpost where each wood trail leaves the footpath (client/src/render/world2/v1-woodland.ts,
 * pure, on the real moontrail ground): none without trails; one per named wood's trail, standing beside the trail's first
 * point (sideM off it), pointing along the trail, carrying the wood's RU/EN name.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { noteV1Tree, resetV1Trees } from '../client/src/render/world2/v1-countryside-env.ts';
import { V1_TRAIL_SIGN, v1Hearts, v1TrailSigns, v1WoodTrails, v1Woodlands } from '../client/src/render/world2/v1-woodland.ts';

const c = createHeightContext(42, 'moontrail', 1);
const st = { seed: 42, mapId: 'moontrail', camp: { x: c.camp.x, y: 0, z: c.camp.z }, villages: [] } as never;
afterEach(() => { resetV1Trees(st); v1Hearts.length = 0; });

describe('W135 v1 trail signs', () => {
  it('no trails: no signs', () => {
    resetV1Trees(st);
    v1Hearts.length = 0;
    expect(v1TrailSigns(st)).toEqual([]);
  });

  it('one sign per named wood trail, beside its start, pointing along it, with the wood name', () => {
    resetV1Trees(st);
    const ux = c.camp.x - c.lake.x, uz = c.camp.z - c.lake.z, ul = Math.hypot(ux, uz) || 1;
    const cx = c.camp.x + (ux / ul) * 150, cz = c.camp.z + (uz / ul) * 150;
    for (let x = -45; x <= 45; x += 4) for (let z = -45; z <= 45; z += 4) noteV1Tree(cx + x, cz + z);
    const w = v1Woodlands(st).find((q) => q.id)!;
    expect(w).toBeTruthy();
    v1Hearts.push({ id: w.id, x: w.x, z: w.z, scale: 3, cleared: 0, kind: 'PineTree_1.glb' });
    const trails = v1WoodTrails(st);
    const signs = v1TrailSigns(st);
    expect(trails.length).toBe(1);
    expect(signs.length).toBe(1);
    const s = signs[0]!, a = trails[0]!.pts[0]!;
    expect(s.id).toBe(w.id);
    expect(s.name).toEqual(w.name);
    expect(Math.hypot(s.dir.x, s.dir.z)).toBeCloseTo(1, 6);
    expect(Math.hypot(s.x - a.x, s.z - a.z)).toBeCloseTo(V1_TRAIL_SIGN.sideM, 6);
    // beside, not ahead: the offset is square to the trail direction
    expect((s.x - a.x) * s.dir.x + (s.z - a.z) * s.dir.z).toBeCloseTo(0, 6);
    // pointing toward the wood: walking along dir brings you closer to the giant
    expect((w.x - a.x) * s.dir.x + (w.z - a.z) * s.dir.z).toBeGreaterThan(0);
  });
});
