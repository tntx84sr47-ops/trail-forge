/**
 * WORLD W108 V1-WAYSIDE — the WQ4 roadside sights beside the v1 footpaths (shared/world/v1-wayside.ts): a waymarker post
 * naming both path ends with the metres along it, and a spring or a bench; on flat dry ground just off the path, clear
 * of the camp fire, the villages and each other; the WQ4 drink / rest rules work on them (roadsideUse with the state);
 * the W107 wayfarers stop at them; deterministic; v2 unchanged.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { nearestPath, v1Paths } from '../shared/world/v1-paths.ts';
import { V1_WAYSIDE, v1Sights, v1VillagesOf } from '../shared/world/v1-wayside.ts';
import { ROADSIDE, roadsideAt, roadsideUse, sightsOf, roadsideSights } from '../shared/world/roadside.ts';
import { v1TravellerPlans } from '../shared/world/travellers.ts';
import type { GameEvent } from '../shared/types.ts';

describe('W108 v1 wayside sights', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: posts with springs and benches beside the footpaths; drink, rest; wayfarers stop`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const st = g.state;
      const vs = v1VillagesOf(st);
      const c = createHeightContext(seed, 'moontrail', 1);
      const s = v1Sights(c, seed, vs);
      const paths = v1Paths(c, seed, vs);
      expect(s.length).toBeGreaterThanOrEqual(5);
      expect(s.some((q) => q.kind === 'spring')).toBe(true);
      expect(s.some((q) => q.kind === 'bench')).toBe(true);
      const names = new Set([...vs.map((v) => v.id), 'camp', 'lake']);
      for (const q of s) {
        expect(q.id.startsWith('rs1:')).toBe(true);
        const d = nearestPath(paths, q.x, q.z).d;
        expect(d).toBeGreaterThan(1.2);
        expect(d).toBeLessThan(2.5);
        expect(c.heightAt(q.x, q.z)).toBeGreaterThan(c.waterLevel + 0.4);
        expect(Math.hypot(q.x - c.camp.x, q.z - c.camp.z)).toBeGreaterThanOrEqual(V1_WAYSIDE.campClearM - 1);
        for (const v of vs) expect(Math.hypot(q.x - v.x, q.z - v.z)).toBeGreaterThanOrEqual(v.r + V1_WAYSIDE.villageClearM - 1);
        expect(q.ways.length).toBe(2);
        for (const w of q.ways) {
          expect(names.has(w!.village)).toBe(true);
          expect(w!.m).toBeGreaterThan(0);
        }
      }
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) expect(Math.hypot(s[i]!.x - s[j]!.x, s[i]!.z - s[j]!.z)).toBeGreaterThanOrEqual(V1_WAYSIDE.gapM - 1e-6);
      expect(sightsOf(c, st)).toEqual(s);
      expect(sightsOf(c)).toEqual([]);
      // the rules: stand at a spring → drink; at a bench → full stamina
      const spring = s.find((q) => q.kind === 'spring')!, bench = s.find((q) => q.kind === 'bench')!;
      st.player.mounted = false;
      st.player.position.x = spring.x + 1; st.player.position.z = spring.z;
      expect(roadsideAt(c, st.player.position.x, st.player.position.z, st)?.id).toBe(spring.id);
      expect(roadsideAt(c, st.player.position.x, st.player.position.z)).toBeNull();
      st.vitals.thirst = 10;
      const ev: GameEvent[] = [];
      expect(roadsideUse(st, ev, c)).toBe(true);
      expect(st.vitals.thirst).toBe(10 + ROADSIDE.springThirst);
      st.player.position.x = bench.x; st.player.position.z = bench.z + 1;
      st.vitals.stamina = 1;
      expect(roadsideUse(st, ev, c)).toBe(true);
      expect(st.vitals.stamina).toBe(st.vitals.maxStamina);
      st.player.position.x = c.camp.x + 900;
      expect(roadsideUse(st, ev, c)).toBe(false);
      // the wayfarers stop at them (sit on a bench / drink at a spring)
      const plans = v1TravellerPlans(c, seed, vs);
      const stops = plans.flatMap((p) => p.segs.filter((q) => q.at?.startsWith('rs1:')));
      expect(stops.length).toBeGreaterThan(0);
      expect(stops.some((q) => q.clip === 'sit')).toBe(true);
      // deterministic
      expect(v1Sights(createHeightContext(seed, 'moontrail', 1), seed, vs)).toEqual(s);
    });
  }

  it('v2 keeps its roadside sights; no v1 sights there', () => {
    const c = createHeightContext(1, 'moontrail', 2);
    if (!c.world2) return;
    expect(v1Sights(c, 1, [])).toEqual([]);
    expect(sightsOf(c)).toEqual(roadsideSights(c));
  });
});
