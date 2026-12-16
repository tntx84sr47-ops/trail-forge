import { describe, expect, it } from 'vitest';
import { NEST_R, NEST_ROOTS, SPROUTS, SPROUT_SEC, WEB_R, WEB_RADIALS, WEB_RINGS, burnLook, dewShine, heartPulse, rootPath, slimeBlobs, sproutGrow, thorns, webDome, webSegments } from '../shared/combat/nest-art-model.ts';

describe('NEST-ART nest shape', () => {
  it('roots rise from the rim and curl in over the heart, 1.1..1.6 m tall', () => {
    for (let i = 0; i < NEST_ROOTS; i++) {
      const p = rootPath(i);
      const base = Math.hypot(p[0]![0], p[0]![2]);
      const tip = Math.hypot(p[p.length - 1]![0], p[p.length - 1]![2]);
      expect(base).toBeCloseTo(NEST_R, 1);
      expect(tip).toBeLessThan(base * 0.3);
      const top = p[p.length - 1]![1];
      expect(top).toBeGreaterThan(1.05);
      expect(top).toBeLessThan(1.65);
      for (const [idx] of thorns(i)) expect(idx).toBeLessThan(p.length);
    }
  });

  it('burn look: glow rises with the burn, then ash', () => {
    expect(burnLook(0, 3)).toEqual({ glow: 0, char: 0, burnt: false });
    expect(burnLook(1.5, 3).glow).toBeCloseTo(0.5);
    expect(burnLook(3, 3).burnt).toBe(true);
  });

  it('the heart breathes 0.6..1', () => {
    for (let t = 0; t < 10; t += 0.1) {
      expect(heartPulse(t)).toBeGreaterThanOrEqual(0.6);
      expect(heartPulse(t)).toBeLessThanOrEqual(1);
    }
  });

  it('sprouts come back over SPROUT_SEC, staggered', () => {
    expect(sproutGrow(0, 0)).toBe(0);
    expect(sproutGrow(SPROUT_SEC, 0)).toBe(1);
    expect(sproutGrow(SPROUT_SEC * 0.2, SPROUTS - 1)).toBe(0); // the last one starts later
    expect(sproutGrow(SPROUT_SEC * 1.2, SPROUTS - 1)).toBe(1);
  });
});

describe('NEST-ART webs and slime', () => {
  it('web: spokes + spiral rings, inside its radius, domed low over the grass', () => {
    const s = webSegments();
    expect(s.length).toBe(WEB_RADIALS * (1 + WEB_RINGS));
    for (const [x0, z0, x1, z1] of s) {
      expect(Math.hypot(x0, z0)).toBeLessThanOrEqual(WEB_R + 1e-6);
      expect(Math.hypot(x1, z1)).toBeLessThanOrEqual(WEB_R + 1e-6);
    }
    expect(webDome(0)).toBeCloseTo(0.26);
    expect(webDome(WEB_R)).toBeCloseTo(0.04);
  });

  it('dew shines at dawn, a little at dusk, not at noon', () => {
    expect(dewShine(0.27)).toBeCloseTo(0.8);
    expect(dewShine(0.5)).toBe(0);
    expect(dewShine(0.76)).toBeGreaterThan(0.2);
  });

  it('slime is a streak longer than wide', () => {
    const b = slimeBlobs();
    const zs = b.map((q) => q[1]);
    const xs = b.map((q) => q[0]);
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan((Math.max(...xs) - Math.min(...xs)) * 2);
  });
});
