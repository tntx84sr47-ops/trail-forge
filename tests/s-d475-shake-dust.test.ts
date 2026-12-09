/* S-d47587d — a dust ring at the boss's feet the frame it shakes into a new phase (every mode). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ShakeDust, dustRing, DUST_N } from '../client/src/combat/shake-dust.ts';

describe('S-d47587d shake dust', () => {
  it('fires once on the step into phase, never on first sight or while it stays in phase', () => {
    const w = new ShakeDust();
    expect(w.watch([{ uid: 'a', mode: 'phase' }])).toEqual([]); // first sight
    expect(w.watch([{ uid: 'a', mode: 'phase' }])).toEqual([]);
    expect(w.watch([{ uid: 'a', mode: 'approach' }, { uid: 'b', mode: 'attack' }])).toEqual([]);
    expect(w.watch([{ uid: 'a', mode: 'phase' }, { uid: 'b', mode: 'phase' }])).toEqual(['a', 'b']);
    expect(w.watch([{ uid: 'a', mode: 'phase' }, { uid: 'b', mode: 'phase' }])).toEqual([]);
  });

  it('forgets a boss that left, so a new spawn with the same uid is a first sight again', () => {
    const w = new ShakeDust();
    w.watch([{ uid: 'a', mode: 'approach' }]);
    w.watch([]);
    expect(w.watch([{ uid: 'a', mode: 'phase' }])).toEqual([]);
  });

  it('the ring sits just outside the feet and grows with the boss, capped', () => {
    const small = dustRing(10, 20, 2);
    expect(small).toHaveLength(DUST_N);
    const r = (p: { x: number; z: number }) => Math.hypot(p.x - 10, p.z - 20);
    for (const p of small) expect(r(p)).toBeCloseTo(0.4 + 2 * 0.28, 5);
    expect(r(dustRing(10, 20, 6)[0]!)).toBeGreaterThan(r(small[0]!));
    expect(r(dustRing(10, 20, 40)[0]!)).toBe(2.6);
  });

  it('boss-render feeds the ring through the shared dust pool, not in the air', () => {
    const src = readFileSync('client/src/combat/boss-render.ts', 'utf8');
    expect(src).toMatch(/shakeDust\.watch\(bosses\)/);
    expect(src).toMatch(/shook\.includes\(b\.uid\) && this\.dustFn && air < 0\.3/);
  });
});
