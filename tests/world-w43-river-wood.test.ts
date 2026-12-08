import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { bridgeDeckAt, riverFlow, waterAt } from '../shared/world/water.ts';
import { LOG_PHYS, fellTree, stepLogs, washedUpAt, type FelledLog } from '../shared/world/logs.ts';

/** W43 (S-7a51143): the river delivers wood — a log that settles in the lake washes up as a wood pile on the bank. */
const afloat = (logs: FelledLog[], id: string, x: number, z: number, surface: number, yaw = 0) => {
  const l = fellTree(logs, id, { id: `t${id}`, x, y: surface, z }, x - 1, z);
  Object.assign(l, { phase: 'float', tilt: Math.PI / 2, yaw, w: 0, x, z, y: surface });
  return l;
};

describe('W43 the river delivers wood', () => {
  it('a log afloat in the lake washes up on a dry bank as a pile with all its wood; without toPile nothing changes', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    // 50 m from the lake centre toward the camp (2.6 m deep on seed 7; the shore is at ~75 m)
    const ang = Math.atan2(c.camp.z - c.lake.z, c.camp.x - c.lake.x);
    const x = c.lake.x + Math.cos(ang) * 50;
    const z = c.lake.z + Math.sin(ang) * 50;
    expect(waterAt(c, x, z, LOG_PHYS.swim).source).toBe('lake');
    const logs: FelledLog[] = [];
    const l = afloat(logs, 'L', x, z, c.waterLevel);
    const qty = l.qty;
    const piles: FelledLog[] = [];
    for (let t = 0; t < 20 && logs.length; t += 0.1) stepLogs(logs, 0.1, { ctx: c, walkers: [] }, (p) => piles.push(p));
    expect(logs.length).toBe(0);
    expect(piles.length).toBe(1);
    const p = piles[0]!;
    expect(p.qty).toBe(qty);
    expect(waterAt(c, p.x, p.z, LOG_PHYS.swim).kind).toBe('dry');
    expect(c.heightAt(p.x, p.z)).toBeGreaterThan(c.waterLevel);
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(45); // the nearest bank, not the camp fallback
    // the same log with no pile callback stays afloat (old callers keep their logs)
    const keep: FelledLog[] = [];
    afloat(keep, 'K', x, z, c.waterLevel);
    for (let t = 0; t < 20; t += 0.1) stepLogs(keep, 0.1, { ctx: c, walkers: [] });
    expect(keep.length).toBe(1);
    expect(keep[0]!.phase).toBe('float');
  });

  it('a log riding a river is not washed up mid-river', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    let tested = 0;
    for (const r of c.world2!.rivers) {
      const sp = r.pts.slice(5, -5).find((p) => Math.hypot(p.x - c.lake.x, p.z - c.lake.z) > c.lakeRadius + 60 && !bridgeDeckAt(c, p.x, p.z) && waterAt(c, p.x, p.z, LOG_PHYS.swim).depth > 0.6);
      if (!sp) continue;
      const f = riverFlow(r, sp.x, sp.z);
      const l = afloat([], 'R', sp.x, sp.z, sp.surface, Math.atan2(f.ux, f.uz));
      l.vx = 0;
      l.vz = 0; // even at rest for a moment: a river is not still water
      expect(washedUpAt(l, c)).toBeNull();
      tested++;
    }
    expect(tested).toBeGreaterThan(0);
  });

  it('a log carried by a river into the lake ends as a pile on the bank (never lost)', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    let tested = 0;
    for (const r of c.world2!.rivers.filter((v) => v.outlet === 'lake')) {
      // 25 m before the mouth, mid-stream
      const sp = [...r.pts].reverse().find((p) => r.length - p.s > 25 && waterAt(c, p.x, p.z, LOG_PHYS.swim).depth > 0.6 && !bridgeDeckAt(c, p.x, p.z));
      if (!sp) continue;
      const f = riverFlow(r, sp.x, sp.z);
      const logs: FelledLog[] = [];
      afloat(logs, 'M', sp.x, sp.z, sp.surface, Math.atan2(f.ux, f.uz));
      const piles: FelledLog[] = [];
      let beached = false;
      for (let t = 0; t < 400 && logs.length; t += 0.1) {
        stepLogs(logs, 0.1, { ctx: c, walkers: [] }, (p) => piles.push(p));
        const g = logs[0];
        if (g && g.phase !== 'float' && Math.hypot(g.vx, g.vz) === 0 && waterAt(c, g.x, g.z, LOG_PHYS.swim).source !== 'lake') { beached = true; break; } // caught on a river bend: pickable there
      }
      if (beached) continue;
      expect(piles.length, r.id).toBe(1);
      expect(waterAt(c, piles[0]!.x, piles[0]!.z, LOG_PHYS.swim).kind).toBe('dry');
      tested++;
    }
    expect(tested).toBeGreaterThan(0);
  });
});
