import { describe, expect, it } from 'vitest';
import { BUBBLES, RIPPLE_EVERY_S, phaseOf, pileKg, puff, sizeOf, splashParts, splashStep, type SplashMemo } from '../client/src/world/drop-splash-model.ts';

/** GFX-58 «things land with a splash or a puff». */
describe('GFX-58 drop splash model', () => {
  it('heavier piles splash and puff more', () => {
    expect(sizeOf(0.2)).toBeCloseTo(0.1, 5);
    expect(sizeOf(30)).toBe(1);
    expect(sizeOf(pileKg('ingot', 10))).toBeGreaterThan(sizeOf(pileKg('fiber', 1)));
    const light = splashParts(0.5, false), heavy = splashParts(20, true);
    expect(heavy[0]!.n).toBeGreaterThan(light[0]!.n);
    expect(heavy[1]!.scale).toBeGreaterThan(light[1]!.scale);
    expect(heavy.map((p) => p.kind)).toEqual(['water', 'ring']);
    expect(puff(20).n).toBeGreaterThan(puff(0.3).n);
  });

  it('a pile throws its burst once, on the frame it comes to rest; a pile already lying there throws nothing', () => {
    const first = splashStep(null, { id: 'a', rest: true }, 0);
    expect(first.plan.burst).toBeNull();
    let m: SplashMemo = splashStep(null, { id: 'b', rest: false }, 0).memo;
    let r = splashStep(m, { id: 'b', rest: false }, 0.1);
    expect(r.plan.burst).toBeNull();
    r = splashStep(r.memo, { id: 'b', rest: true }, 0.2);
    expect(r.plan.burst).toBe('land');
    r = splashStep(r.memo, { id: 'b', rest: true }, 0.3);
    expect(r.plan.burst).toBeNull();
    m = splashStep(null, { id: 'c', rest: false }, 0).memo;
    expect(splashStep(m, { id: 'c', rest: true, float: true }, 1).plan.burst).toBe('water');
  });

  it('a sunk pile sends up a few bubble rings, then stops', () => {
    let r = splashStep(splashStep(null, { id: 's', rest: false }, 0).memo, { id: 's', rest: true, sunk: true }, 1);
    let n = 0;
    for (let t = 1; t < 20; t += 0.1) {
      r = splashStep(r.memo, { id: 's', rest: true, sunk: true }, t);
      if (r.plan.bubble) n++;
      expect(r.plan.ripple).toBe(false);
    }
    expect(n).toBe(BUBBLES.count);
  });

  it('a floating pile ripples now and then, about every RIPPLE_EVERY_S', () => {
    let r = splashStep(null, { id: 'f', rest: true, float: true }, 0);
    let n = 0;
    for (let t = 0; t < 60; t += 0.1) {
      r = splashStep(r.memo, { id: 'f', rest: true, float: true }, t);
      if (r.plan.ripple) n++;
    }
    expect(n).toBeGreaterThan(60 / (RIPPLE_EVERY_S * 1.3));
    expect(n).toBeLessThan(60 / (RIPPLE_EVERY_S * 0.75));
    expect(phaseOf('a')).not.toBe(phaseOf('b'));
  });
});
