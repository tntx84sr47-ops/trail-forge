/**
 * WORLD WQ4 A3 — road travellers (shared/world/travellers.ts): v2 worlds get a few wayfarers walking between villages,
 * v1 none; the same plan every time and the same pose for the same clock (every client agrees, nothing saved); they
 * never jump (no teleport over a whole cycle, and the cycle wraps seamlessly); while walking they stay on or right
 * beside the road; they drink standing at springs and sit at benches, at the sight itself; they rest in the far
 * village and come back; the two ways of one road keep to opposite verges.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { roadsideSights } from '../shared/world/roadside.ts';
import { TRAVEL, travellerAt, travellerPlans, travellersAt, travellerWhen } from '../shared/world/travellers.ts';

describe('WQ4 A3 road travellers', () => {
  const c = createHeightContext(7, 'moontrail', 2);
  const plans = travellerPlans(c);

  it('v2 has a few, v1 none; deterministic plan and pose', () => {
    expect(plans.length).toBeGreaterThanOrEqual(3);
    expect(plans.length).toBeLessThanOrEqual(TRAVEL.max);
    expect(travellerPlans(createHeightContext(7, 'moontrail', 1))).toEqual([]);
    const again = travellerPlans(createHeightContext(7, 'moontrail', 2));
    expect(JSON.stringify(again)).toBe(JSON.stringify(plans));
    expect(JSON.stringify(travellersAt(c, 1234.5))).toBe(JSON.stringify(travellersAt(createHeightContext(7, 'moontrail', 2), 1234.5)));
    const ids = new Set(c.world2!.villages.map((v) => (v as { id: string }).id));
    for (const p of plans) {
      expect(ids.has(p.from) && ids.has(p.to)).toBe(true);
      expect(p.from).not.toBe(p.to);
      expect(p.length).toBeGreaterThanOrEqual(TRAVEL.minLen);
    }
  });

  it('no teleport over a whole cycle, wrap included; on or beside the road while walking', () => {
    const w = c.world2!;
    const dt = 0.5;
    for (const p of plans) {
      let prev = travellerAt(p, -dt);
      let offRoad = 0, walking = 0;
      for (let t = 0; t <= p.cycle + dt; t += dt) {
        const q = travellerAt(p, t);
        expect(Math.hypot(q.x - prev.x, q.z - prev.z)).toBeLessThanOrEqual(TRAVEL.speed * dt + 0.05);
        if (q.clip === 'walk') {
          walking++;
          // on the road, or within a few metres of it (stepping over to a sight)
          let near = (w.roadAt(q.x, q.z)?.w ?? 0) > 0.05;
          for (let a = 0; a < 12 && !near; a++) for (const r of [2, 4, 6, 8]) if ((w.roadAt(q.x + Math.sin(a * 0.52) * r, q.z + Math.cos(a * 0.52) * r)?.w ?? 0) > 0.3) near = true;
          if (!near) offRoad++;
        }
        prev = q;
      }
      expect(walking).toBeGreaterThan(0);
      expect(offRoad / walking).toBeLessThan(0.02);
    }
  });

  it('drink at springs standing, sit at benches, rest in the far village and come back', () => {
    const sights = new Map(roadsideSights(c).map((s) => [s.id, s]));
    let sat = 0, drank = 0;
    for (const p of plans) {
      const stops = p.segs.filter((s) => s.at);
      expect(stops.some((s) => s.at === p.to)).toBe(true);
      expect(stops.some((s) => s.at === p.from)).toBe(true);
      for (const s of stops) {
        const sg = sights.get(s.at!);
        if (!sg) continue;
        expect(s.clip).toBe(sg.kind === 'bench' ? 'sit' : 'idle');
        expect(Math.hypot(s.ax - sg.x, s.az - sg.z)).toBeLessThan(2);
        if (sg.kind === 'bench') sat++;
        else drank++;
      }
      const t = travellerWhen(p, 'sit', 'rs:');
      if (t !== null) {
        const q = travellerAt(p, t);
        expect(q.clip).toBe('sit');
        expect(q.at?.startsWith('rs:')).toBe(true);
      }
    }
    expect(sat).toBeGreaterThan(0);
    expect(drank).toBeGreaterThan(0);
  });

  it('there and back keep to opposite verges of the road', () => {
    const p = plans[0]!;
    const walks = p.segs.filter((s) => s.clip === 'walk' && Math.hypot(s.bx - s.ax, s.bz - s.az) > 3);
    // a forward piece and the return piece nearest to it: about 2 × side apart, not on top of each other
    const half = Math.floor(walks.length / 2);
    const out = walks[Math.floor(half / 2)]!;
    const mid = { x: (out.ax + out.bx) / 2, z: (out.az + out.bz) / 2 };
    let best = Infinity;
    for (const s of walks.slice(half)) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
      const f = Math.max(0, Math.min(1, ((mid.x - s.ax) * dx + (mid.z - s.az) * dz) / l2));
      best = Math.min(best, Math.hypot(s.ax + dx * f - mid.x, s.az + dz * f - mid.z));
    }
    expect(best).toBeGreaterThan(TRAVEL.side);
    expect(best).toBeLessThan(TRAVEL.side * 2 + 1.5);
  });
});
