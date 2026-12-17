import { describe, expect, it } from 'vitest';
import { breathStep, effortOf, mouthOf, type Subject } from '../client/src/actors/folk-breath-model';
import { BREATH } from '../shared/combat/beast-breath';

const S = (o: Partial<Subject> = {}): Subject => ({ uid: 'hero', kind: 'adult', x: 0, y: 0, z: 0, yaw: 0, speed: 0, ...o });
const run = (subs: Subject[], secs: number, line: number, frost: number, weather = 'clear') => {
  const timers = new Map<string, number>();
  const by: Record<string, number> = {};
  for (let t = 0; t < secs; t += 0.1) for (const p of breathStep(subs, 0.1, line, frost, weather, timers, 0, 0, 10).puffs) by[p.uid] = (by[p.uid] ?? 0) + 1;
  return by;
};

describe('GFX-50 breath in the cold', () => {
  it('no puffs in the warm day, puffs on a frosty night and just under the snowline', () => {
    expect(run([S()], 30, 500, 0)).toEqual({});
    expect(run([S()], 30, 500, 1, 'fog').hero).toBeGreaterThan(5);
    expect(run([S({ y: 495 })], 30, 500, 0).hero).toBeGreaterThan(5);
  });

  it('running and galloping breathe faster than standing', () => {
    const still = run([S()], 60, 0, 1).hero!;
    const run6 = run([S({ speed: 6 })], 60, 0, 1).hero!;
    expect(run6).toBeGreaterThan(still * 1.8);
    expect(effortOf('horse', 11)).toBe(1);
    expect(effortOf('adult', 0)).toBe(0);
  });

  it('mouths: a horse puffs in front of its head, a rider from the saddle, swimmers not at all', () => {
    const h = mouthOf(S({ kind: 'horse', yaw: 0 }));
    expect(h.z).toBeGreaterThan(0.9);
    expect(h.y).toBeGreaterThan(1.5);
    expect(mouthOf(S({ mounted: true })).y).toBeGreaterThan(mouthOf(S()).y + 0.8);
    expect(mouthOf(S({ kind: 'child' })).y).toBeLessThan(mouthOf(S()).y);
    expect(run([S({ swimming: true })], 30, 0, 1)).toEqual({});
    expect(mouthOf(S({ mouthUp: 0.9, kind: 'child' })).y).toBeCloseTo(0.9);
    expect(mouthOf(S({ mouthUp: 1.5, mounted: true })).y).toBeCloseTo(1.5); // measured on the drawn rider: no extra saddle
    expect(mouthOf(S({ mouthUp: 9 })).y).toBeCloseTo(1.58); // nonsense measure: the table
  });

  it('budget, range and nearest first', () => {
    const timers = new Map<string, number>();
    const far = S({ uid: 'far', x: BREATH.range + 5 });
    const subs = [far, S({ uid: 'b', x: 3 }), S({ uid: 'a', x: 1 })];
    const r = breathStep(subs, 10, 0, 1, 'clear', timers, 0, 0, 1);
    expect(r.puffs.map((p) => p.uid)).toEqual(['a']);
    expect(breathStep(subs, 10, 0, 1, 'clear', new Map(), 0, 0, 5).puffs.map((p) => p.uid)).toEqual(['a', 'b']);
  });
});
