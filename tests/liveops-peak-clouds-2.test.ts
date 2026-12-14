import { describe, expect, it } from 'vitest';
import {
  capTarget, glowAllowed, glowEnvelope, glowGap, GLOW_GAP_MAX, GLOW_GAP_MIN, GLOW_LEN, MAX_SUMMITS, pickGlow, puffSeeds, PUFFS,
} from '../client/src/render/peak-clouds-model.ts';

/** GFX-PEAK-CLOUDS-2: in-cloud lightning rules (client/src/render/peak-clouds-model.ts has no three import). */
describe('GFX-PEAK-CLOUDS-2 in-cloud lightning', () => {
  it('only storm caps glow: not clear, fog or plain rain', () => {
    expect(glowAllowed(capTarget('storm').dark)).toBeGreaterThan(0.9);
    for (const w of ['clear', 'fog', 'rain']) expect(glowAllowed(capTarget(w).dark)).toBe(0);
  });
  it('a glow is a short uneven flicker that ends', () => {
    expect(glowEnvelope(-0.01)).toBe(0);
    expect(glowEnvelope(0.02)).toBeGreaterThan(0.5);
    expect(glowEnvelope(0.1)).toBeLessThan(glowEnvelope(0.02)); // a dip between pulses
    expect(glowEnvelope(0.17)).toBe(1);
    expect(glowEnvelope(GLOW_LEN + 0.01)).toBe(0);
    expect(glowEnvelope(GLOW_LEN - 0.01)).toBeLessThan(0.01); // fades out, no pop
    for (let t = 0; t < 1; t += 0.01) { const v = glowEnvelope(t); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });
  it('quiet gaps of 4–12 s, varied, deterministic', () => {
    const gaps = Array.from({ length: 200 }, (_, i) => glowGap(i));
    for (const g of gaps) { expect(g).toBeGreaterThanOrEqual(GLOW_GAP_MIN); expect(g).toBeLessThanOrEqual(GLOW_GAP_MAX); }
    expect(new Set(gaps.map((g) => g.toFixed(2))).size).toBeGreaterThan(100);
    expect(glowGap(7)).toBe(glowGap(7));
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(6.5);
    expect(mean).toBeLessThan(9.5);
  });
  it('lights a shown puff in the middle of a cap, on every summit over time', () => {
    const seeds = puffSeeds(PUFFS * MAX_SUMMITS);
    const hit = new Set<number>();
    for (let i = 1; i <= 60; i++) {
      const p = pickGlow(i, 3, seeds, 1)!;
      expect(p).toBeTruthy();
      const o = (p.summit * PUFFS + p.puff) * 4;
      expect(seeds[o + 2]!).toBeGreaterThan(0.2);
      expect(seeds[o + 2]!).toBeLessThan(0.8);
      hit.add(p.summit);
    }
    expect(hit.size).toBe(3);
  });
  it('never lights a hidden puff; nothing without summits', () => {
    const seeds = puffSeeds(PUFFS * MAX_SUMMITS);
    for (let i = 1; i <= 40; i++) {
      const p = pickGlow(i, 2, seeds, 0.5);
      if (p) expect(seeds[(p.summit * PUFFS + p.puff) * 4 + 3]!).toBeLessThan(0.5);
    }
    expect(pickGlow(1, 0, seeds, 1)).toBeNull();
    expect(pickGlow(1, 2, seeds, 0)).toBeNull();
  });
});
