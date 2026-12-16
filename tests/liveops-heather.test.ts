import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BURN, burnt, cellClumps, cellStrip, charOf, keptAt, MOOR, moorAt, moorCellsAround, mosaic, stripIn, stripLocal, stripsAround, type BurnStrip, type MoorEnv } from '../client/src/render/heather-model.ts';
import { moorEnv } from '../client/src/render/heather-env.ts';
import { TARN, tarns } from '../client/src/render/tarns-model.ts';
import { tarnEnv } from '../client/src/render/tarns-env.ts';

const v2 = (seed: number) => createGame({ seed, worldV: 2, mapId: 'moontrail' } as never).state;

/** A plain synthetic world: height by a function, open ground, no wood unless asked. */
const flat = (h: (x: number, z: number) => number, density = 0): MoorEnv => ({
  height: h, ok: () => true, density: () => density, camp: { x: 0, z: 0 }, keep: [],
});

describe('GFX-HEATHER H1: the heather moor', () => {
  it('moor only on the open high ground: not low, not wooded, not steep', () => {
    expect(moorAt(flat(() => 10), 200, 200)).toBe(0);
    expect(moorAt(flat(() => 60), 200, 200)).toBe(1);
    expect(moorAt(flat(() => MOOR.minY + MOOR.fade / 2), 200, 200)).toBeCloseTo(0.5, 5);
    expect(moorAt(flat(() => 60, 0.6), 200, 200)).toBe(0);
    expect(moorAt(flat((x) => 60 + x * 0.9), 200, 200)).toBe(0); // ~42°
    expect(moorAt(flat((x) => 60 + x * 0.2), 200, 200)).toBe(1); // ~11°
  });

  it('a patchy mosaic: heather where the mosaic is high, none where it is low, bilberry only by the wood', () => {
    const seed = 5, e = flat(() => 80), ew = flat(() => 80, 0.25);
    const all = [], allW = [];
    for (let cx = 10; cx < 40; cx++) for (let cz = 10; cz < 40; cz++) { all.push(...cellClumps(e, seed, cx, cz)); allW.push(...cellClumps(ew, seed, cx, cz)); }
    expect(all.length).toBeGreaterThan(500);
    expect(all.every((c) => c.kind === 'heather' && mosaic(seed, c.x, c.z) > MOOR.heather)).toBe(true);
    expect(all.every((c) => c.bloom >= 0 && c.bloom <= 1 && c.s > 0.4 && c.s < 2)).toBe(true);
    expect(allW.some((c) => c.kind === 'bilberry')).toBe(true);
    expect(allW.filter((c) => c.kind === 'bilberry').every((c) => mosaic(seed, c.x, c.z) <= MOOR.heather)).toBe(true);
    // patches, not an even sprinkle: a good share of the 10 m cells is bare
    const per = new Map<string, number>();
    for (const c of all) { const k = `${Math.floor(c.x / 10)},${Math.floor(c.z / 10)}`; per.set(k, (per.get(k) ?? 0) + 1); }
    expect(900 - per.size).toBeGreaterThan(60);
    expect(cellClumps(e, seed, 20, 20)).toEqual(cellClumps(e, seed, 20, 20));
  });

  it('clear of the camp, keep circles and whatever env.clear refuses', () => {
    const seed = 9;
    const e: MoorEnv = { ...flat(() => 80), camp: { x: 150, z: 150 }, keep: [{ x: 250, z: 250, r: 12 }], clear: (x) => x < 320 };
    const cl = [];
    for (let cx = 5; cx < 40; cx++) for (let cz = 5; cz < 40; cz++) cl.push(...cellClumps(e, seed, cx, cz));
    expect(cl.length).toBeGreaterThan(100);
    expect(cl.every((c) => Math.hypot(c.x - 150, c.z - 150) >= MOOR.campClear && Math.hypot(c.x - 250, c.z - 250) >= 12 && c.x < 320)).toBe(true);
  });

  it('a share keeps a fixed subset; the cells cover the reach disc', () => {
    const cl = [];
    for (let cx = 10; cx < 30; cx++) for (let cz = 10; cz < 30; cz++) cl.push(...cellClumps(flat(() => 80), 3, cx, cz));
    const half = cl.filter((c) => keptAt(c, 0.5)), most = cl.filter((c) => keptAt(c, 0.8));
    expect(half.length / cl.length).toBeGreaterThan(0.35);
    expect(half.length / cl.length).toBeLessThan(0.65);
    expect(half.every((c) => keptAt(c, 0.8))).toBe(true);
    expect(most.length).toBeGreaterThan(half.length);
    const cells = moorCellsAround(5, 5, 30);
    for (let a = 0; a < 40; a++) {
      const x = 5 + Math.cos(a) * 29, z = 5 + Math.sin(a) * 29;
      expect(cells.some(([cx, cz]) => cx === Math.floor(x / MOOR.cell) && cz === Math.floor(z / MOOR.cell))).toBe(true);
    }
  });

  it('null on v1; on v2 Moontrail moor on the high ground, off the tarns, on good ground', () => {
    expect(moorEnv(createGame({ seed: 42, worldV: 1 } as never).state)).toBeNull();
    for (const seed of [1, 42, 777]) {
      const st = v2(seed), e = moorEnv(st)!;
      const ts = tarns(tarnEnv(st)!, seed);
      let n = 0, moor = 0;
      const cl = [];
      for (let x = -900; x <= 900; x += 30) for (let z = -900; z <= 900; z += 30) { n++; if (moorAt(e, x, z) > 0) moor++; }
      expect(moor / n).toBeGreaterThan(0.05);
      expect(moor / n).toBeLessThan(0.3);
      for (let cx = -90; cx < 90; cx += 4) for (let cz = -90; cz < 90; cz += 4) cl.push(...cellClumps(e, seed, cx, cz));
      expect(cl.length).toBeGreaterThan(300);
      for (const c of cl) {
        expect(e.height(c.x, c.z)).toBeGreaterThanOrEqual(MOOR.minY);
        expect(e.ok(c.x, c.z)).toBe(true);
        for (const t of ts) expect(Math.hypot(t.x - c.x, t.z - c.z)).toBeGreaterThan(Math.max(...t.radii) + TARN.shore);
      }
    }
  });
});

describe('GFX-HEATHER H2: the muirburn mosaic', () => {
  const strip: BurnStrip = { x: 300, z: 300, yaw: 0.4, len: 40, wide: 12, age: 'fresh', seed: 1234 };

  it('a strip is a long ragged rectangle in its own frame', () => {
    expect(stripIn(strip, 300, 300)).toBeGreaterThan(4);
    const along = (u: number, v: number) => ({ x: 300 + u * Math.cos(0.4) - v * Math.sin(0.4), z: 300 + u * Math.sin(0.4) + v * Math.cos(0.4) });
    let p = along(14, 0);
    expect(stripIn(strip, p.x, p.z)).toBeGreaterThan(0);
    expect(stripLocal(strip, p.x, p.z).u).toBeCloseTo(14, 5);
    p = along(0, 10);
    expect(stripIn(strip, p.x, p.z)).toBeLessThan(0);
    p = along(30, 0);
    expect(stripIn(strip, p.x, p.z)).toBeLessThan(0);
  });

  it('the burn takes the ling: none in a fresh strip, low green regrowth in a young one, shorter in a building one; bilberry and the ling outside stay', () => {
    const c = { kind: 'heather' as const, x: 300, z: 300, yaw: 0, s: 1.2, bloom: 0.8, tint: 0.5 };
    expect(burnt(c, [strip])).toBeNull();
    const y = burnt(c, [{ ...strip, age: 'young' }])!;
    expect(y.age).toBe('young');
    expect(y.s).toBeLessThan(c.s * 0.6);
    expect(y.bloom).toBe(0);
    const b = burnt(c, [{ ...strip, age: 'building' }])!;
    expect(b.age).toBe('building');
    expect(b.s).toBeLessThan(c.s);
    expect(b.s).toBeGreaterThan(y.s);
    expect(burnt({ ...c, kind: 'bilberry' }, [strip])).toEqual({ ...c, kind: 'bilberry' });
    expect(burnt({ ...c, x: 360 }, [strip])).toEqual({ ...c, x: 360 });
  });

  it('charred stems only inside a fresh strip, about BURN.stems per 100 m²', () => {
    const e = flat(() => 80);
    const ch = charOf(e, strip);
    expect(ch.length).toBeGreaterThan((strip.len * strip.wide * BURN.stems) / 100 * 0.5);
    expect(ch.every((p) => stripIn(strip, p.x, p.z) > 0)).toBe(true);
    expect(charOf(e, { ...strip, age: 'young' })).toEqual([]);
  });

  it('strips lie on heather moor along the contour, in all three ages, the same every time', () => {
    // a slope rising toward +z: the strips run along x (yaw ≈ 0 or π)
    const e = flat((_x, z) => 80 + z * 0.15);
    const ss: BurnStrip[] = [];
    for (let bx = 2; bx < 30; bx++) for (let bz = 2; bz < 30; bz++) { const s = cellStrip(e, 7, bx, bz); if (s) ss.push(s); }
    expect(ss.length).toBeGreaterThan(40);
    for (const s of ss) {
      expect(mosaic(7, s.x, s.z)).toBeGreaterThan(MOOR.heather);
      expect(Math.abs(Math.sin(s.yaw))).toBeLessThan(0.05);
      expect(s.len).toBeGreaterThan(s.wide);
    }
    for (const a of ['fresh', 'young', 'building']) expect(ss.some((s) => s.age === a)).toBe(true);
    expect(stripsAround(e, 7, 800, 800, 200)).toEqual(stripsAround(e, 7, 800, 800, 200));
  });

  it('on v2 Moontrail: some strips of each age on the real moor, clear of the camp', () => {
    for (const seed of [1, 42, 777]) {
      const e = moorEnv(v2(seed))!;
      const ss = stripsAround(e, seed, 0, 0, 960);
      expect(ss.length).toBeGreaterThan(5);
      expect(ss.some((s) => s.age === 'fresh')).toBe(true);
      for (const s of ss) {
        expect(moorAt(e, s.x, s.z)).toBe(1);
        expect(Math.hypot(s.x - e.camp.x, s.z - e.camp.z)).toBeGreaterThan(MOOR.campClear);
      }
    }
  });
});
