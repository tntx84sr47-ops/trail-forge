import { describe, expect, it } from 'vitest';
import { TRAIL, distLabel, hash01, lairTrail, printAlpha, rimSpot, snowShadowAlpha, trailClarity, trailDist, trailLine } from '../shared/combat/lair-trails.ts';

const lair = { id: 'boss_white_elk', x: 100, z: -50, radius: 18 };

describe('LAIR-COMPASS boss trails after rain', () => {
  it('shows only on wet ground, clearer as it soaks', () => {
    expect(trailClarity(0)).toBe(0);
    expect(trailClarity(TRAIL.wetOn)).toBe(0);
    expect(trailClarity(0.4)).toBeGreaterThan(0);
    expect(trailClarity(0.4)).toBeLessThan(1);
    expect(trailClarity(TRAIL.wetFull)).toBe(1);
  });

  it('starts 150..240 m out and ends at the wake ring, prints evenly spaced', () => {
    for (let rain = 0; rain < 20; rain++) {
      const tr = lairTrail(lair, rain);
      expect(tr.length).toBeGreaterThan(10);
      const d0 = Math.hypot(tr[0].x - lair.x, tr[0].z - lair.z);
      expect(d0).toBeGreaterThanOrEqual(TRAIL.minM - 1);
      expect(d0).toBeLessThanOrEqual(TRAIL.maxM + 1);
      const end = tr[tr.length - 1];
      const de = Math.hypot(end.x - lair.x, end.z - lair.z);
      expect(de).toBeGreaterThan(lair.radius);
      expect(de).toBeLessThan(lair.radius + 4 + TRAIL.stepM + 1);
      expect(end.t).toBe(1);
      for (let i = 1; i < tr.length; i++) {
        const s = Math.hypot(tr[i].x - tr[i - 1].x, tr[i].z - tr[i - 1].z);
        expect(s).toBeGreaterThan(TRAIL.stepM * 0.5);
        expect(s).toBeLessThan(TRAIL.stepM * 2);
      }
    }
  });

  it('is the same for the same rain and different for the next one', () => {
    expect(lairTrail(lair, 3)).toEqual(lairTrail(lair, 3));
    const a = lairTrail(lair, 3)[0];
    const b = lairTrail(lair, 4)[0];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1);
  });

  it('respects the ground test: a rejected far end tries another way, rejected prints are skipped', () => {
    const north = (x: number, z: number) => z <= lair.z; // only south of the lair is allowed
    const tr = lairTrail(lair, 1, north);
    for (const p of tr) expect(p.z).toBeLessThanOrEqual(lair.z);
    expect(lairTrail(lair, 1, () => false)).toEqual([]);
  });

  it('the far (old) end fades, the near end is full', () => {
    expect(printAlpha(0, 1)).toBeCloseTo(0.35);
    expect(printAlpha(1, 1)).toBe(1);
    expect(printAlpha(1, 0.5)).toBe(0.5);
  });

  it('distance to the trail finds a walker on it', () => {
    const tr = lairTrail(lair, 2);
    const mid = tr[Math.floor(tr.length / 2)];
    expect(trailDist(tr, mid.x + 3, mid.z)).toBeLessThan(4);
    expect(trailDist([], 0, 0)).toBe(Infinity);
  });

  it('lines are RU / EN and calm', () => {
    const n = { ru: 'Белый олень', en: 'White Elk' };
    expect(trailLine(n, true, true)).toContain('логову');
    expect(trailLine(n, true, false)).toContain('lead to its lair');
    expect(trailLine(null, false, false)).toMatch(/where do they lead/);
    for (const l of [trailLine(n, true, true), trailLine(n, false, false)]) expect(l).not.toMatch(/kill|hunt|убей|охот/i);
  });

  it('hash01 stays in 0..1', () => {
    for (let i = 0; i < 200; i++) {
      const h = hash01(`k${i}`);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });
});

describe('LAIR-COMPASS minimap rim', () => {
  it('inside the range → null (drawn as a normal mark)', () => {
    expect(rimSpot({ x: 0, z: 0, yaw: 0 }, { x: 10, z: 10 }, 120, 50)).toBeNull();
  });

  it('beyond the range → on the rim at its bearing (heading-up)', () => {
    // yaw 0: forward is +z → up on the minimap (negative y)
    const a = rimSpot({ x: 0, z: 0, yaw: 0 }, { x: 0, z: 500 }, 120, 50)!;
    expect(a.dist).toBe(500);
    expect(Math.hypot(a.rx, a.ry)).toBeCloseTo(50);
    expect(a.ry).toBeLessThan(-49);
    // same basis as the lair marks inside the minimap: +x world at yaw 0 → screen left (rx = -dx)
    const b = rimSpot({ x: 0, z: 0, yaw: 0 }, { x: 500, z: 0 }, 120, 50)!;
    expect(b.rx).toBeLessThan(-49);
    // turning to face it brings it to the top
    const c = rimSpot({ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 500, z: 0 }, 120, 50)!;
    expect(c.ry).toBeLessThan(-49);
  });

  it('distance labels', () => {
    expect(distLabel(318, true)).toBe('320 м');
    expect(distLabel(318, false)).toBe('320 m');
    expect(distLabel(1240, false)).toBe('1.2 km');
  });
});

describe('LAIR-COMPASS shadows on snow', () => {
  it('no snow: unchanged; snow: darker, bosses more; capped', () => {
    expect(snowShadowAlpha(0.5, 0, true)).toBe(0.5);
    expect(snowShadowAlpha(0.5, 1, true)).toBeCloseTo(0.675);
    expect(snowShadowAlpha(0.5, 1, false)).toBeCloseTo(0.59);
    expect(snowShadowAlpha(0.9, 1, true)).toBe(0.95);
    expect(snowShadowAlpha(0.5, 2, true)).toBeCloseTo(0.675);
  });
});
