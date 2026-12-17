import { describe, expect, it } from 'vitest';
import {
  V1_TRAMPLE, TRAMPLE_WALKERS, TRAMPLE_MAX_W, TrampleMemory, PlantGrid, bendAt, splatTrample,
} from '../client/src/render/world2/v1-trample-core';

describe('W148 V1-TRAMPLE-MEADOW core', () => {
  it('horses and large animals trample wider; small animals do not trample', () => {
    expect(TRAMPLE_WALKERS.horse).toBeGreaterThan(TRAMPLE_WALKERS.hero);
    expect(TRAMPLE_WALKERS.elk).toBeGreaterThan(1);
    for (const k of ['rabbit', 'fox', 'duck', 'squirrel']) expect(TRAMPLE_WALKERS[k]).toBeUndefined();
    expect(TRAMPLE_MAX_W).toBe(Math.max(...Object.values(TRAMPLE_WALKERS)));
    const m = new TrampleMemory();
    m.walk('h:1', 0, 0, 0, 1.5);
    m.walk('h:1', 1, 0, 0.3, 1.5);
    expect(m.pts[0].w).toBe(1.5);
    const r = V1_TRAMPLE.radius;
    expect(bendAt(m.pts, 1, r * 1.2, 1).k).toBeGreaterThan(0); // past a person's reach, inside a horse's
    expect(bendAt([{ ...m.pts[0], w: 1 }], 1, r * 1.2, 1).k).toBe(0);
  });

  it('the grid finds the plants a wide walker bends', () => {
    const xs = [0, 0.9, 1.5], zs = [0, 0, 0];
    const g = new PlantGrid(xs, zs, 3);
    const out = new Set<number>();
    g.near([{ x: 0, z: 0, t: 0, hx: 1, hz: 0, w: 1.5 }], out);
    expect([...out].sort()).toEqual([0, 1]);
  });

  it('the texture holds the bend and the lean of the track, and nothing elsewhere', () => {
    const n = 32, cm = 0.25, x0 = -4, z0 = -4, out = new Uint8Array(n * n * 4);
    const pts = [];
    for (let x = -2; x <= 2; x += 0.35) pts.push({ x, z: 0, t: 0, hx: 1, hz: 0 });
    const set = splatTrample(pts, 1, x0, z0, n, cm, out);
    expect(set).toBeGreaterThan(30);
    const cell = (x: number, z: number) => { const i = Math.floor((x - x0) / cm), j = Math.floor((z - z0) / cm); return out.subarray((j * n + i) * 4, (j * n + i) * 4 + 4); };
    const mid = cell(0.1, 0.1);
    expect(mid[0]).toBeGreaterThan(230); // flat on the track
    const b = bendAt(pts, 0.125, 0.125, 1); // the same as the CPU answer at the cell centre
    expect(mid[0]).toBe(Math.round(255 * b.k));
    expect(Math.abs((mid[1] / 255) * 2 - 1 - b.dx)).toBeLessThan(0.01);
    const side = cell(0.1, 0.5);
    expect((side[2] / 255) * 2 - 1).toBeGreaterThan(0.3); // leans out of the track (+z)
    const far = cell(0.1, 3.1);
    expect([...far]).toEqual([0, 128, 128, 0]);
    expect(splatTrample(pts, 200, x0, z0, n, cm, out)).toBe(0); // stood back up
  });
});
