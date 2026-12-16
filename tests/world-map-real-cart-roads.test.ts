/**
 * WORLD MAP-REAL-31 — cart roads on the map: the trail edges any village-to-village cart road drives are known by road id
 * (both directions), so the map can draw them as broad beaten tracks; foot-only trails stay out.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import type { World2Model } from '../shared/world/index.ts';
import { cartRoadKeys, villageRoad } from '../shared/world/caravan-route.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';

describe('MAP-REAL-31 cart roads', () => {
  const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
  const vs = g.state.villages;
  const keys = cartRoadKeys(vs);
  it('names real roads of the v2 model, both ways, and only some of them (foot trails stay thin)', () => {
    const w = createHeightContext(42, 'moontrail', 2).world2 as World2Model;
    const ids = new Set(w.roads.map((r) => r.id));
    const used = w.roads.filter((r) => keys.has(r.id));
    console.log('[MAP-REAL-31] cart roads', used.length, 'of', w.roads.length);
    expect(used.length).toBeGreaterThan(3);
    expect(used.length).toBeLessThan(w.roads.length);
    for (const k of keys) {
      const [a, b] = k.split('~');
      expect(keys.has(`${b}~${a}`)).toBe(true);
      expect(ids.has(k) || ids.has(`${b}~${a}`), k).toBe(true);
    }
  });
  it('every edge on a village road is in the set; story-gated edges are not', () => {
    const nodeAt = new Map(WORLD_MAP.trailGraph.nodes.map((n) => [`${n.x},${n.z}`, n.id]));
    const r = villageRoad(vs[0]!, vs[1]!)!;
    const ids = r.map((q) => nodeAt.get(`${q.x},${q.z}`)).filter(Boolean) as string[];
    for (let i = 1; i < ids.length; i++) if (ids[i] !== ids[i - 1]) expect(keys.has(`${ids[i - 1]}~${ids[i]}`), `${ids[i - 1]}~${ids[i]}`).toBe(true);
    for (const e of WORLD_MAP.trailGraph.edges.filter((x) => x.gate)) expect(keys.has(`${e.a}~${e.b}`), `gate ${e.a}~${e.b}`).toBe(false);
  });
  it('is cached per village set and changes with it', () => {
    expect(cartRoadKeys(vs)).toBe(keys);
    const fewer = cartRoadKeys(vs.slice(0, 2));
    expect(fewer.size).toBeLessThan(keys.size);
    expect(cartRoadKeys([])).toEqual(new Set());
  });
});
