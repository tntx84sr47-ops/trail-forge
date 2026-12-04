import { describe, expect, it } from 'vitest';
import { BUILDING_CLEAR, EXTRA_CLEAR, NODE_CLEAR, G6_VILLAGE, TIER_DENSITY, START_DIST, STOP_DIST, lifePoints, nearestLifeVillage, type LifeVillage } from '../client/src/village-life-model.ts';
import { PROFILE } from '../client/src/g6/village-model.ts';

const village = (id: string): LifeVillage => ({
  id,
  center: { x: 100, z: -50 },
  radius: 30,
  buildings: [
    { x: 100, z: -50 },
    { x: 106, z: -50 },
    { x: 94, z: -44 },
    { x: 100, z: -58 },
  ],
});
const flat = () => 5;
const lake = (x: number) => (x > 140 ? 0 : 5);

describe('T-5 village life points', () => {
  it('gives one slot per profile job, deterministic', () => {
    for (const id of Object.keys(G6_VILLAGE)) {
      const a = lifePoints(village(id), flat, 1);
      expect(a).toHaveLength(PROFILE[G6_VILLAGE[id]!].jobs.length);
      expect(lifePoints(village(id), flat, 1)).toEqual(a);
    }
  });
  it('keeps clear of buildings and of each other, and off the water', () => {
    const v = village('meadow');
    const pts = lifePoints(v, lake, 1).filter((p): p is NonNullable<typeof p> => !!p);
    expect(pts.length).toBeGreaterThanOrEqual(6);
    for (const p of pts) {
      expect(lake(p.x)).toBeGreaterThan(1.4);
      for (const b of v.buildings) expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeGreaterThanOrEqual(BUILDING_CLEAR);
    }
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) expect(Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.z - pts[j]!.z)).toBeGreaterThanOrEqual(EXTRA_CLEAR);
  });
  it('keeps clear of trees and rocks (resource nodes)', () => {
    const v = village('meadow');
    const free = lifePoints(v, flat, 1).filter((p): p is NonNullable<typeof p> => !!p);
    const nodes = free.map((p) => ({ x: p.x + 0.5, z: p.z - 0.4 }));
    const moved = lifePoints(v, flat, 1, nodes);
    const pts = moved.filter((p): p is NonNullable<typeof p> => !!p);
    expect(pts.length).toBeGreaterThanOrEqual(free.length - 1);
    for (const p of pts) for (const n of nodes) expect(Math.hypot(p.x - n.x, p.z - n.z)).toBeGreaterThanOrEqual(NODE_CLEAR);
    expect(moved).not.toEqual(lifePoints(v, flat, 1));
  });
  it('fishing needs a shore: none on flat land, a bank point when water exists', () => {
    const jobs = PROFILE.lakeside.jobs;
    const fi = jobs.indexOf('fish');
    expect(lifePoints(village('lakeside'), flat, 1)[fi]).toBeNull();
    const shore = (x: number, z: number) => (Math.hypot(x - 100, z + 50) > 18 ? 0 : 5);
    const p = lifePoints(village('lakeside'), shore, 1)[fi]!;
    expect(p).toBeTruthy();
    expect(shore(p.x, p.z)).toBeGreaterThan(1.4);
    const d = Math.hypot(p.x - 100, p.z + 50);
    expect(d).toBeGreaterThan(14);
    expect(d).toBeLessThan(19);
  });
  it('unknown villages get nothing; nearest village has start/stop hysteresis; tiers scale density', () => {
    expect(lifePoints(village('florida-coast'), flat, 1)).toEqual([]);
    const vs = [village('forest')];
    expect(nearestLifeVillage(vs, 100 + START_DIST - 1, -50, null)?.id).toBe('forest');
    expect(nearestLifeVillage(vs, 100 + START_DIST + 5, -50, null)).toBeNull();
    expect(nearestLifeVillage(vs, 100 + START_DIST + 5, -50, 'forest')?.id).toBe('forest');
    expect(nearestLifeVillage(vs, 100 + STOP_DIST + 1, -50, 'forest')).toBeNull();
    expect(TIER_DENSITY.camp).toBeLessThan(TIER_DENSITY.town);
  });
});
