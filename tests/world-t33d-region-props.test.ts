/**
 * WORLD T-33 T33d — region props from the packs (shared/world/region-props.ts): every region with small props gets
 * them round its village and beside its finds; each prop is one of its own pack's kinds; on dry, gentle ground off the
 * road, apart from each other; in a live world they keep clear of stables, pastures, rails, roadside sights, builds and
 * village buildings; deterministic per terrain.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';
import { stables } from '../shared/world/stables.ts';
import { rails } from '../shared/world/horse-hitch.ts';
import { roadsideSights } from '../shared/world/roadside.ts';
import { PROPS, PROPS_CLEAR, SMALL_PROPS, propsClear, regionProps } from '../shared/world/region-props.ts';
import { REGION_PACKS, regionFinds } from '../shared/world/region-packs.ts';

describe('T-33 T33d region props', () => {
  for (const seed of [7, 11]) {
    it(`seed ${seed}: own-pack kinds round villages and finds, on flat dry ground off the road, apart`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const ps = regionProps(c);
      expect(ps.length).toBeGreaterThan(60);
      const kindsOf = new Map(REGION_PACKS.map((p) => [p.id, new Set((p as unknown as { props: string[] }).props)]));
      const byRegion: Record<string, number> = {};
      for (const p of ps) {
        expect(SMALL_PROPS.has(p.kind), p.kind).toBe(true);
        expect(kindsOf.get(p.region)!.has(p.kind), `${p.region}:${p.kind}`).toBe(true);
        expect(waterAt(c, p.x, p.z, 1.3).kind).toBe('dry');
        expect(c.world2!.roadAt(p.x, p.z)?.w ?? 0).toBeLessThan(PROPS.roadW);
        byRegion[p.region] = (byRegion[p.region] ?? 0) + 1;
      }
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) expect(Math.hypot(ps[i]!.x - ps[j]!.x, ps[i]!.z - ps[j]!.z)).toBeGreaterThanOrEqual(PROPS.gap - 1e-9);
      for (const r of ['lake', 'forest', 'meadow', 'ridge', 'lighthouse']) expect(byRegion[r] ?? 0, r).toBeGreaterThan(3);
      // round the villages that have a pack (Moontrail: lakeside, forest, meadow, ridge)
      for (const v of c.world2!.villages.filter((a) => ['lakeside', 'forest', 'meadow', 'ridge'].includes(a.id))) {
        const near = ps.filter((p) => p.at === `v:${v.id}`);
        expect(near.length, v.id).toBeGreaterThanOrEqual(PROPS.perVillage - 3);
        for (const p of near) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeGreaterThanOrEqual(v.radius + PROPS.ringIn - 1e-6);
      }
      // beside most finds
      const finds = regionFinds(c);
      expect(finds.filter((f) => ps.some((p) => p.at === `f:${f.id}`)).length).toBeGreaterThan(finds.length * 0.7);
      expect(JSON.stringify(regionProps(createHeightContext(seed, 'moontrail', 2)))).toBe(JSON.stringify(ps));
    });
  }

  it('in a live world: clear of stables, rails, roadside sights, builds and village buildings', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    for (let k = 0; k < 20; k++) g.tick(0.25);
    const c = createHeightContext(7, 'moontrail', 2);
    const ps = propsClear(g.state, c);
    expect(stables(g.state).length, 'stables exist (the check below means something)').toBeGreaterThan(0);
    expect(rails(g.state).length, 'rails exist').toBeGreaterThan(0);
    expect(ps.length).toBeGreaterThan(50);
    expect(ps.length).toBeLessThanOrEqual(regionProps(c).length);
    for (const p of ps) {
      for (const s of stables(g.state)) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThanOrEqual(PROPS_CLEAR.stable);
      for (const r of rails(g.state)) expect(Math.hypot(r.x - p.x, r.z - p.z)).toBeGreaterThanOrEqual(PROPS_CLEAR.rail);
      for (const s of roadsideSights(c)) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThanOrEqual(PROPS_CLEAR.roadside);
      for (const v of g.state.villages) for (const b of v.buildings as unknown as { x: number; z: number }[]) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(1.5);
    }
  });
});
