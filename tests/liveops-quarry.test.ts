/**
 * GFX-QUARRY Q1 (client/src/render/quarry-model.ts, no three import): a quarry stands a short walk out of a village where
 * the hill rises steeply above a gentler foot, its face looking down the slope, below the snow line, all its floor parts
 * on good ground, clear of the camp, the keep circles, the villages, the circles to avoid and each other; the cut rock
 * stands above its foot at the face and dives into the hill behind; deterministic per world.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FLOOR_PARTS, FOLD, QUARRY, WALLS, fieldWalls, foldGapHalf, foldPieces, folds, quarries, quarryOn, quarryYaw, rockTop } from '../client/src/render/quarry-model.ts';
import { wallEnv } from '../client/src/render/quarry-env.ts';
import { insideField } from '../client/src/render/fields-model.ts';
import { partAt } from '../client/src/render/woodcraft-model.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';
import { TreeIndex } from '../client/src/render/windthrow-model.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-QUARRY', () => {
  it('Q1: quarries by the villages, on a steep slope above a gentler floor, below the snow', () => {
    for (const seed of [1, 42, 777]) {
      const { e, seed: s2 } = env(seed);
      const qs = quarries(e, s2);
      expect(qs.length).toBeGreaterThanOrEqual(2);
      let bad = 0;
      for (const q of qs) {
        const v = e.villages.find((w) => w.id === q.village)!;
        const d = Math.hypot(q.x - v.x, q.z - v.z);
        if (d < v.r + QUARRY.dMin - 0.01 || d > v.r + QUARRY.dMax + 0.01) bad++;
        const y0 = e.height(q.x, q.z);
        if (y0 > QUARRY.maxY) bad++;
        // the hill rises into the face (+z) and falls away over the floor (−z)
        const up = partAt(q, 0, QUARRY.faceProbe), down = partAt(q, 0, -QUARRY.floorD);
        if (e.height(up.x, up.z) - y0 < Math.tan((QUARRY.slopeMin * Math.PI) / 180) * QUARRY.faceProbe - 0.01) bad++;
        if (e.height(down.x, down.z) > y0 + 0.01) bad++;
        for (const [lx, lz] of FLOOR_PARTS) {
          const p = partAt(q, lx, lz);
          if (!e.ok(p.x, p.z)) bad++;
        }
        if (Math.hypot(q.x - e.camp.x, q.z - e.camp.z) < QUARRY.campClear) bad++;
        if ((e.keep ?? []).some((k) => Math.hypot(k.x - q.x, k.z - q.z) < k.r + QUARRY.width)) bad++;
        if (qs.some((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < QUARRY.gap)) bad++;
        if (q.faceH < QUARRY.faceH[0] || q.faceH > QUARRY.faceH[1]) bad++;
      }
      expect(bad).toBe(0);
      expect(JSON.stringify(quarries(e, s2))).toBe(JSON.stringify(qs));
    }
  });

  it('the Ridge village gets two, and the circles to avoid and the trees are kept clear', () => {
    const { e, seed } = env(1);
    const qs = quarries(e, seed);
    expect(qs.filter((q) => q.village === 'ridge').length).toBe(QUARRY.ridge);
    const q = qs[0]!;
    const avoid = [{ x: q.x, z: q.z, r: 30 }];
    expect(quarries(e, seed, undefined, avoid).some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 30 + QUARRY.width)).toBe(false);
    // a tree standing on the first one's face: it moves
    const c = partAt(q, 0, 1);
    expect(quarries(e, seed, new TreeIndex([{ x: c.x, z: c.z }])).some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 1)).toBe(false);
  });

  it('a flat field is no quarry; the rock stands at the face and dives into the hill', () => {
    const { e } = env(1);
    const flat = { ...e, height: () => 10 };
    expect(quarryYaw(flat, e.villages[0]!.x + 120, e.villages[0]!.z)).toBeNull();
    const q = { village: 'x', x: 0, z: 0, yaw: 0, faceH: 5, tint: 0.3, burning: false };
    expect(rockTop(q, 0, -1)).toBeNaN();
    expect(rockTop(q, 0, 0.5)).toBeGreaterThan(5 * QUARRY.bench * 0.7);
    expect(rockTop(q, 0, QUARRY.benchD + 0.5)).toBeGreaterThan(rockTop(q, 0, 0.5));
    // ten metres back it is well below the face's top (a 17° hill there rises 3 m: buried)
    expect(rockTop(q, 0, QUARRY.benchD + 10)).toBeLessThan(5 - 3.5);
    // the sides are lower than the middle
    expect(rockTop(q, QUARRY.width / 2 - 0.1, QUARRY.benchD + 0.5)).toBeLessThan(rockTop(q, 0, QUARRY.benchD + 0.5));
  });

  it('Q2: a lime kiln beside every face on good ground, about two in three of them firing', () => {
    let all = 0, firing = 0, bad = 0;
    for (const seed of [1, 42, 777, 5, 9]) {
      const { e, seed: s2 } = env(seed);
      for (const q of quarries(e, s2)) {
        all++;
        if (q.burning) firing++;
        for (const part of [QUARRY.kiln, QUARRY.lime, QUARRY.brush]) {
          const p = partAt(q, part.x, part.z);
          if (!e.ok(p.x, p.z)) bad++;
        }
        // beside the face, not in front of it: clear of its width
        if (Math.abs(QUARRY.kiln.x) < QUARRY.width / 2 + 2) bad++;
      }
    }
    expect(bad).toBe(0);
    expect(firing).toBeGreaterThan(all * 0.3);
    expect(firing).toBeLessThan(all);
  });

  it('Q3: dry-stone walls round the Meadow fields, outside them, a gate toward the village, never on a road or water', () => {
    for (const seed of [1, 42]) {
      const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
      g.tick(0.25);
      const e = wallEnv(g.state)!;
      expect(e.fields.length).toBeGreaterThan(5);
      const w = fieldWalls(e.fields, g.state.seed, e.village, e.blocked);
      expect(w.pieces.length).toBeGreaterThan(e.fields.length * 20);
      expect(w.gates.length).toBeGreaterThanOrEqual(e.fields.length * 0.6);
      let bad = 0;
      for (const p of w.pieces) {
        if (e.blocked(p.x, p.z)) bad++;
        // never inside a field's crop: just outside its edge
        if (e.fields.some((f) => insideField(f, p.x, p.z, WALLS.offset - 0.3))) bad++;
        if (p.s <= 0 || p.s > 1 + 1e-9) bad++;
      }
      // no two pieces on top of each other (neighbouring fields share one wall)
      const keys = new Set(w.pieces.map((p) => `${Math.round(p.x)},${Math.round(p.z)}`));
      expect(keys.size).toBeGreaterThan(w.pieces.length * 0.9);
      for (const q of w.gates) if (w.pieces.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < WALLS.gate / 2)) bad++;
      expect(bad).toBe(0);
      expect(JSON.stringify(fieldWalls(e.fields, g.state.seed, e.village, e.blocked))).toBe(JSON.stringify(w));
    }
  });

  it('Q4: a round sheep fold by each village on open flat ground, its gateway toward the village', () => {
    for (const seed of [1, 42]) {
      const { e, seed: s2 } = env(seed);
      const fs = folds(e, s2);
      expect(fs.length).toBeGreaterThanOrEqual(e.villages.length - 1);
      let bad = 0;
      for (const f of fs) {
        const v = e.villages.find((w) => w.id === f.village)!;
        const d = Math.hypot(f.x - v.x, f.z - v.z);
        if (d < v.r + FOLD.dMin - 0.01 || d > v.r + FOLD.dMax + 0.01) bad++;
        // the gateway (+z) is the point of the ring nearest the village
        const gw = partAt(f, 0, FOLD.r), back = partAt(f, 0, -FOLD.r);
        if (Math.hypot(gw.x - v.x, gw.z - v.z) >= Math.hypot(back.x - v.x, back.z - v.z)) bad++;
        const ps = foldPieces(f);
        for (const p of ps) {
          if (Math.abs(Math.hypot(p.x - f.x, p.z - f.z) - FOLD.r) > 0.01) bad++;
          if (Math.hypot(p.x - gw.x, p.z - gw.z) < FOLD.gap / 2) bad++;
        }
        if (ps.length < 15) bad++;
      }
      expect(bad).toBe(0);
    }
    expect(foldGapHalf()).toBeGreaterThan(FOLD.gap / 2 - 0.01);
    expect(foldGapHalf()).toBeLessThan(FOLD.gap);
  });

  it('?quarry=0 turns it off', () => {
    expect(quarryOn('')).toBe(true);
    expect(quarryOn('?quarry=0')).toBe(false);
  });
});
