/**
 * WORLD WQ4 A5 — traveller rumours (travellerRumour): a real place of an allowed kind (never a story boss / rescue /
 * story encounter), 25–600 m from the listener, the metres and compass way right (north = -z, the map's top); the
 * same answer every time; different travellers can name different places; v1 / nothing near → null.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { RUMOUR_KINDS, travellerPlans, travellerRumour } from '../shared/world/travellers.ts';

describe('WQ4 A5 traveller rumours', () => {
  const c = createHeightContext(7, 'moontrail', 2);
  const plans = travellerPlans(c);
  const w = c.world2!;

  it('a real place of an allowed kind, distance and way right, deterministic', () => {
    let n = 0;
    for (const [x, z] of [[0, 0], [-300, -200], [300, -100], [-280, 150], [420, 260]] as const) {
      for (const p of plans) {
        const r = travellerRumour(c, p, x, z);
        if (!r) continue;
        n++;
        expect(JSON.stringify(travellerRumour(c, p, x, z))).toBe(JSON.stringify(r));
        const q = w.poi.find((o) => (o as { id: string }).id === r.id)!;
        expect(q).toBeTruthy();
        expect(RUMOUR_KINDS).toContain(q.kind);
        expect(['story_boss', 'rescue', 'story_encounter']).not.toContain(q.kind);
        const d = Math.hypot(q.x - x, q.z - z);
        expect(d).toBeGreaterThan(25);
        expect(d).toBeLessThanOrEqual(600);
        expect(Math.abs(r.m - d)).toBeLessThanOrEqual(5.01);
        if (Math.abs(q.z - z) > 3 * Math.abs(q.x - x)) expect(r.dir).toBe(q.z < z ? 'n' : 's');
        if (Math.abs(q.x - x) > 3 * Math.abs(q.z - z)) expect(r.dir).toBe(q.x > x ? 'e' : 'w');
      }
    }
    expect(n).toBeGreaterThan(10);
    const ids = new Set(plans.map((p) => travellerRumour(c, p, 0, 0)?.id));
    expect(ids.size).toBeGreaterThan(1);
  });

  it('nothing near or v1: null', () => {
    expect(travellerRumour(c, plans[0]!, 5000, 5000)).toBeNull();
    expect(travellerRumour(createHeightContext(7, 'moontrail', 1), plans[0]!, 0, 0)).toBeNull();
  });
});
