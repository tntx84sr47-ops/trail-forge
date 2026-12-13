/* LIVEOPS UNDERGROWTH-BUDGET: the camp undergrowth keeps a full-density near ring and a thinned far ring within the
   per-quality triangle budget (client/src/render/undergrowth-budget.ts, hook in render/terrain.ts createUndergrowth). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { budgetUndergrowth, pickWithinTris, UNDERGROWTH_TRI_BUDGET, NEAR_SHARE, type Inst } from '../client/src/render/undergrowth-budget';

/** a duck-typed InstancedMesh: `n` instances at radius r = rMin + (rMax - rMin) * k / n around (0, 0) */
function fake(n: number, tris: number, rMin: number, rMax: number) {
  const array = new Float32Array(n * 16);
  for (let i = 0; i < n; i++) {
    const r = rMin + ((rMax - rMin) * i) / n;
    const ang = i * 2.399;
    array[i * 16] = 1; array[i * 16 + 5] = 1; array[i * 16 + 10] = 1; array[i * 16 + 15] = 1;
    array[i * 16 + 12] = Math.cos(ang) * r;
    array[i * 16 + 14] = Math.sin(ang) * r;
  }
  return { count: n, geometry: { getAttribute: () => ({ count: tris * 3 }), index: null }, instanceMatrix: { array, needsUpdate: false } };
}
const camp = () => [fake(520, 88, 10, 160), fake(1050, 32, 8, 120), fake(220, 192, 8, 130)]; // high: bushes, flowers, ferns
const radius = (m: ReturnType<typeof fake>, i: number) => Math.hypot(m.instanceMatrix.array[i * 16 + 12]!, m.instanceMatrix.array[i * 16 + 14]!);
const tris = (ms: ReturnType<typeof fake>[], t = [88, 32, 192]) => ms.reduce((s, m, k) => s + m.count * t[k]!, 0);

describe('LIVEOPS undergrowth triangle budget', () => {
  it('high: 121.6k → ≤ 60k, every set kept nearest-first, the far ring thinned (not cut)', () => {
    const ms = camp();
    expect(tris(ms)).toBe(121_600);
    const r = budgetUndergrowth(ms, 0, 0, 'high');
    expect(r.before).toBe(121_600);
    expect(r.after).toBeLessThanOrEqual(UNDERGROWTH_TRI_BUDGET.high);
    expect(r.after).toBeGreaterThan(UNDERGROWTH_TRI_BUDGET.high * 0.97);
    expect(tris(ms)).toBe(r.after);
    for (const m of ms) {
      expect(m.instanceMatrix.needsUpdate).toBe(true);
      for (let i = 1; i < m.count; i++) expect(radius(m, i)).toBeGreaterThanOrEqual(radius(m, i - 1) - 1e-6);
      expect(radius(m, m.count - 1), 'the far ring still has plants').toBeGreaterThan(100);
    }
  });
  it('the near ring keeps full density: every plant within the NEAR_SHARE radius survives', () => {
    const ms = camp();
    const items: Inst[] = [];
    ms.forEach((m, set) => { for (let i = 0; i < m.count; i++) items.push({ set, i, d: radius(m, i), tris: [88, 32, 192][set]! }); });
    const kept = pickWithinTris(items, 60_000);
    const sorted = [...items].sort((a, b) => a.d - b.d);
    let acc = 0, nearR = 0;
    for (const x of sorted) { if (acc + x.tris > 60_000 * NEAR_SHARE) break; acc += x.tris; nearR = x.d; }
    const keptSet = new Set(kept.map((x) => `${x.set}:${x.i}`));
    const near = items.filter((x) => x.d <= nearR);
    expect(near.length).toBeGreaterThan(400);
    for (const x of near) expect(keptSet.has(`${x.set}:${x.i}`)).toBe(true);
    const far = items.filter((x) => x.d > nearR);
    const farKept = far.filter((x) => keptSet.has(`${x.set}:${x.i}`)).length;
    expect(farKept / far.length).toBeGreaterThan(0.2);
    expect(farKept / far.length).toBeLessThan(0.6);
  });
  it('low and anything already under budget are untouched', () => {
    const low = [fake(72, 88, 10, 160), fake(96, 32, 8, 120)];
    const before = low.map((m) => Float32Array.from(m.instanceMatrix.array));
    expect(budgetUndergrowth(low, 0, 0, 'low')).toEqual({ before: 9408, after: 9408 });
    low.forEach((m, k) => { expect(m.count).toBe([72, 96][k]); expect(m.instanceMatrix.array).toEqual(before[k]); expect(m.instanceMatrix.needsUpdate).toBe(false); });
    const med = [fake(220, 88, 10, 160), fake(90, 192, 8, 130)];
    expect(budgetUndergrowth(med, 0, 0, 'medium').after).toBe(36_640);
  });
  it('ultra and medium respect their budgets', () => {
    const ultra = [fake(780, 88, 10, 160), fake(1600, 32, 8, 120), fake(320, 192, 8, 130)];
    expect(budgetUndergrowth(ultra, 0, 0, 'ultra').after).toBeLessThanOrEqual(120_000);
    const med = [fake(220, 88, 10, 160), fake(380, 32, 8, 120), fake(90, 192, 8, 130)];
    const r = budgetUndergrowth(med, 0, 0, 'medium');
    expect(r.before).toBe(48_800);
    expect(r.after).toBeLessThanOrEqual(40_000);
  });
  it('terrain.ts wires it once, after the plants are placed', () => {
    const src = readFileSync('client/src/render/terrain.ts', 'utf8');
    const hook = src.indexOf('budgetUndergrowth([bushes, flowers, ...(fernN > 0 ? [ferns] : [])], camp.x, camp.z, quality); // ==== LIVEOPS ====');
    expect(hook).toBeGreaterThan(src.indexOf('if (fernN > 0) placeAround(ferns, fernN, 8, 130, 0.2);'));
    expect(src.split('budgetUndergrowth(').length).toBe(2);
  });
});
