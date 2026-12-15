/**
 * GFX-HOMESTEADS H1 (client/src/render/homesteads-model.ts + homesteads-env.ts, no three import): every village of a v2
 * world gets two kitchen gardens and a washing line in the ring just outside its buildings and inside the tree-free
 * band, on dry, gently sloped ground off the roads, clear of the village buildings, the stables and pastures, the
 * hitching rails, piers, places, props and quest sites; laundry comes in for rain and night; cloth swings with the wind.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { beeAt, beesOut, clothSwing, HOME, inLot, WALL_OF, wallRuns, WALLS, homesteadLots, homesteadsOn, laundryOut, lotPoints, lotRing, LOTS } from '../client/src/render/homesteads-model.ts';
import { homeEnv } from '../client/src/render/homesteads-env.ts';

function world(seed: number, mapId: 'moontrail' | 'florida') {
  const g = createGame({ seed, worldV: 2, mapId } as never);
  for (let i = 0; i < 4; i++) g.tick(0.25); // stables and rails are placed on the first ticks
  return g;
}

describe('GFX-HOMESTEADS H1–H3: gardens, washing lines, orchards, bee yards, walls and hedges round the villages', () => {
  for (const mapId of ['moontrail', 'florida'] as const) {
    for (const seed of [1, 42, 777]) {
      it(`${mapId} seed ${seed}: each village gets its lots on free ground`, () => {
        const g = world(seed, mapId);
        const st = g.state;
        const env = homeEnv(st)!;
        expect(env).toBeTruthy();
        expect(st.villages.length).toBeGreaterThan(0);
        expect(env.keep!.length).toBeGreaterThan(20);
        const lots = homesteadLots(env, st.seed);
        for (const v of env.villages) {
          const mine = lots.filter((l) => l.village === v.id);
          // a village squeezed by the lake or a road may lose one lot, never all
          expect(mine.length, `${v.id}`).toBeGreaterThanOrEqual(LOTS.length - 1);
          expect(mine.some((l) => l.kind === 'garden'), v.id).toBe(true);
        }
        expect(lots.length).toBeGreaterThanOrEqual(env.villages.length * LOTS.length - 2);
        for (const l of lots) {
          const v = env.villages.find((q) => q.id === l.village)!;
          const [rIn, rOut] = lotRing(v.radius);
          let lo = Infinity, hi = -Infinity;
          for (const [x, z] of lotPoints(l.x, l.z, l.yaw, l.w, l.d)) {
            const r = Math.hypot(x - v.x, z - v.z);
            expect(r).toBeGreaterThan(rIn - 0.6); // corners swing a little inside the ring line
            expect(r).toBeLessThan(rOut + 1.5);
            expect(env.road(x, z)).toBe(false);
            expect(env.water(x, z)).toBe(false);
            expect(env.blocked?.(x, z) ?? false).toBe(false);
            for (const k of env.keep!) expect(Math.hypot(k.x - x, k.z - z)).toBeGreaterThanOrEqual(k.r);
            for (const b of v.buildings) expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThanOrEqual(b.r + HOME.buildingClear);
            const y = env.heightAt(x, z);
            lo = Math.min(lo, y); hi = Math.max(hi, y);
          }
          expect(hi - lo).toBeLessThanOrEqual(HOME.maxRise);
          // local +z points away from the village (the gate on −z faces the houses)
          expect(Math.hypot(l.x + Math.sin(l.yaw) - v.x, l.z + Math.cos(l.yaw) - v.z)).toBeGreaterThan(Math.hypot(l.x - v.x, l.z - v.z));
          for (const o of lots) if (o !== l) expect(Math.hypot(o.x - l.x, o.z - l.z)).toBeGreaterThan(Math.hypot(o.w, o.d) / 2 + Math.hypot(l.w, l.d) / 2 + HOME.gap - 1e-6);
        }
        // H2: an orchard and a bee yard in most villages; adding them never moved an H1 lot
        expect(lots.filter((l) => l.kind === 'orchard').length).toBeGreaterThanOrEqual(env.villages.length - 1);
        expect(lots.filter((l) => l.kind === 'bees').length).toBeGreaterThanOrEqual(env.villages.length - 1);
        expect(homesteadLots(env, st.seed, LOTS.filter((d) => d.stage === 1))).toEqual(lots.filter((l) => l.stage === 1));
        // H3: walls and hedges beside the roads leaving the stony / farmed villages, on free verges only
        const runs = wallRuns(env, env.roads ?? [], lots);
        for (const v of env.villages) {
          if (!WALL_OF[v.id]) continue;
          const len = runs.filter((r) => r.village === v.id).reduce((a, r) => a + r.pts.length, 0);
          expect(len, `${v.id} wall metres`).toBeGreaterThan(25);
          expect(runs.filter((r) => r.village === v.id).every((r) => r.kind === WALL_OF[v.id])).toBe(true);
        }
        for (const r of runs) {
          expect(r.pts.length * WALLS.step).toBeGreaterThanOrEqual(WALLS.minRun);
          const v = env.villages.find((q) => q.id === r.village)!;
          for (let i = 0; i < r.pts.length; i++) {
            const p = r.pts[i]!;
            expect(env.road(p.x, p.z)).toBe(false);
            expect(env.water(p.x, p.z)).toBe(false);
            for (const l of lots) expect(inLot(l, p.x, p.z, WALLS.lotClear)).toBe(false);
            for (const k of env.keep!) expect(Math.hypot(k.x - p.x, k.z - p.z)).toBeGreaterThanOrEqual(k.r);
            for (const b of v.buildings) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThanOrEqual(b.r + HOME.buildingClear);
            // a road is close by (it is a verge wall), and the run is continuous
            const hit = env.roads!.some((rd) => rd.pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < rd.halfWidth + q.band + WALLS.verge + 6));
            expect(hit).toBe(true);
            if (i) expect(Math.hypot(p.x - r.pts[i - 1]!.x, p.z - r.pts[i - 1]!.z)).toBeLessThanOrEqual(WALLS.maxJump);
          }
        }
        // deterministic: the same world gives the same lots
        expect(homesteadLots(homeEnv(world(seed, mapId).state)!, seed)).toEqual(lots);
      });
    }
  }

  it('the ring sits outside the building ring and inside the tree-free band', () => {
    for (const r of [22, 24, 28, 35]) {
      const [a, b] = lotRing(r);
      expect(a).toBeGreaterThan(5 + 0.55 * r + 3);
      expect(b).toBeLessThan(r + 10);
      expect(b - a).toBeGreaterThan(5.5); // a garden fits radially
    }
  });

  it('laundry is out on dry days only; cloth leans downwind and flutters more when light', () => {
    expect(laundryOut('clear', 0.5)).toBe(true);
    expect(laundryOut('fog', 0.4)).toBe(true);
    expect(laundryOut('rain', 0.5)).toBe(false);
    expect(laundryOut('storm', 0.5)).toBe(false);
    expect(laundryOut('clear', 0.05)).toBe(false);
    expect(laundryOut('clear', 0.9)).toBe(false);
    const calm = Math.abs(clothSwing(0.1, 0, 0, 1, 0, 0.2));
    const windy = Math.abs(clothSwing(0.9, 0.8, 0, 1, 0, 0.2));
    expect(windy).toBeGreaterThan(calm * 2);
    // along the line (wind edge-on) the sheet hardly leans
    expect(Math.abs(clothSwing(0.9, 0, Math.PI / 2, 0, 0, 0.2))).toBeLessThan(0.2);
    // a light cloth moves more over time than a heavy sheet
    const range = (light: number) => {
      let lo = Infinity, hi = -Infinity;
      for (let t = 0; t < 10; t += 0.05) { const s = clothSwing(0.5, 0.5, 0, t, 0, light); lo = Math.min(lo, s); hi = Math.max(hi, s); }
      return hi - lo;
    };
    expect(range(1)).toBeGreaterThan(range(0.1) * 2);
    for (let t = 0; t < 20; t += 0.37) expect(Math.abs(clothSwing(1, 1, 0, t, 1, 1))).toBeLessThanOrEqual(1.1);
  });

  it('H2: bees fly on dry mild days near their hive, low over the flowers', () => {
    expect(beesOut('clear', 0.5, 0.3)).toBe(true);
    expect(beesOut('rain', 0.5, 0.3)).toBe(false);
    expect(beesOut('storm', 0.5, 0.3)).toBe(false);
    expect(beesOut('clear', 0.1, 0.3)).toBe(false);
    expect(beesOut('clear', 0.5, 0.95)).toBe(false);
    let moved = 0;
    for (let i = 0; i < 24; i++) {
      let last = beeAt(i, 0, 2.4);
      for (let t = 0; t < 30; t += 0.25) {
        const q = beeAt(i, t, 2.4);
        expect(Math.hypot(q.x, q.z)).toBeLessThan(2.4 + 0.2);
        expect(q.y).toBeGreaterThan(0.2);
        expect(q.y).toBeLessThan(1.5);
        moved += Math.hypot(q.x - last.x, q.z - last.z);
        last = q;
      }
    }
    expect(moved / 24 / 120).toBeGreaterThan(0.05); // they keep moving
  });

  it('?homesteads=0 switches them off', () => {
    expect(homesteadsOn('')).toBe(true);
    expect(homesteadsOn('?homesteads=0')).toBe(false);
  });
});
