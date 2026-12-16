/**
 * WORLD W109 V1-WAYFARER-TALK — the WQ4 A4 talk with the v1 footpath wayfarers (shared/world/travellers.ts travellerTalk
 * with the state): where they are going (a village or 'camp') and the path metres still to go, where from, and the W108
 * wayside spring / bench they last rested at; v2 talk unchanged (no state = v2 roadside sights).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { travellerAt, travellerTalk, v1TravellerPlans } from '../shared/world/travellers.ts';
import { v1Sights, v1VillagesOf } from '../shared/world/v1-wayside.ts';

describe('W109 talk with the v1 wayfarers', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: going / metres / from / the wayside sight they rested at`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const st = g.state;
      const c = createHeightContext(seed, 'moontrail', 1);
      const vs = v1VillagesOf(st);
      const plans = v1TravellerPlans(c, seed, vs);
      const sights = new Set(v1Sights(c, seed, vs).map((q) => q.id));
      let passedSeen = 0, campSeen = 0;
      for (const p of plans) {
        const ends = new Set([p.from, p.to]);
        let lastM = Infinity, legGoing = '';
        for (let t = 0; t < p.cycle; t += 4) {
          const pose = travellerAt(p, t - p.phase);
          const tk = travellerTalk(c, p, t - p.phase, pose.x, pose.z, st);
          expect(ends.has(tk.going)).toBe(true);
          expect(ends.has(tk.from)).toBe(true);
          expect(tk.going).not.toBe(tk.from);
          expect(tk.m).toBeGreaterThanOrEqual(0);
          expect(tk.m).toBeLessThanOrEqual(p.length + 40);
          // walking one way, the metres to go only shrink
          if (tk.going === legGoing && pose.clip === 'walk') expect(tk.m).toBeLessThanOrEqual(lastM + 1);
          legGoing = tk.going;
          lastM = tk.m;
          if (tk.passed) {
            expect(sights.has(tk.passed.id)).toBe(true);
            passedSeen++;
          }
          if (tk.going === 'camp') campSeen++;
        }
      }
      expect(passedSeen).toBeGreaterThan(0);
      expect(campSeen).toBeGreaterThan(0);
      // without the state (the v2 call), no v1 sight is named
      const p0 = plans.find((p) => p.segs.some((s) => s.at?.startsWith('rs1:')))!;
      const s0 = p0.segs.find((s) => s.at?.startsWith('rs1:'))!;
      const tAfter = s0.t0 + s0.dur + 2 - p0.phase;
      expect(travellerTalk(c, p0, tAfter, 0, 0, st).passed?.id).toBe(s0.at);
      expect(travellerTalk(c, p0, tAfter, 0, 0).passed).toBeNull();
    });
  }
});
