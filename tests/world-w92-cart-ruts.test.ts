/* WORLD W92 CART-RUTS: pure rules (client/src/render/world2/snow-tracks-model.ts imports no three). */
import { describe, expect, it } from 'vitest';
import { TRACKS, startWalker, stepWalker, wheelPair } from '../client/src/render/world2/snow-tracks-model.ts';

describe('W92 cart ruts', () => {
  it('a rolling axle lays rut pieces on its own line (no left / right foot offset), one per wheel stride', () => {
    const w = startWalker(0, 0);
    const pts: { x: number; z: number; yaw: number }[] = [];
    for (let z = 0.05; z <= 10; z += 0.05) {
      const p = stepWalker(w, 0, z, 'wheel');
      if (p) pts.push(p);
    }
    expect(pts.length).toBeGreaterThanOrEqual(Math.floor(10 / (TRACKS.strideWheel + 0.05)) - 1);
    for (const p of pts) {
      expect(Math.abs(p.x)).toBeLessThan(1e-9);
      expect(p.yaw).toBeCloseTo(0);
    }
  });

  it('each rut piece spans the distance rolled (even in big frame steps), so the rut is one continuous groove', () => {
    const w = startWalker(0, 0);
    let end = 0; // far end of the rut so far
    for (let z = 0.3; z <= 12; z += 0.3) {
      const p = stepWalker(w, 0, z, 'wheel');
      if (!p) continue;
      const lo = p.z - (p.len + TRACKS.wheel[1]) / 2;
      expect(lo).toBeLessThanOrEqual(end + 1e-9); // no gap behind this piece
      end = p.z + (p.len + TRACKS.wheel[1]) / 2;
    }
    expect(end).toBeGreaterThan(11);
  });

  it('the two wheels sit ±wheelHalf across the heading, matching the cart model (±0.43 × 1.4 m)', () => {
    const [a, b] = wheelPair(5, 5, 0); // heading +z
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(TRACKS.wheelHalf * 2);
    expect(a.z).toBeCloseTo(5);
    expect(b.z).toBeCloseTo(5);
    expect(TRACKS.wheelHalf).toBeCloseTo(0.43 * 1.4, 1);
    const [c, d] = wheelPair(0, 0, Math.PI / 2); // heading +x: wheels spread along z
    expect(c.x).toBeCloseTo(0);
    expect(Math.abs(c.z - d.z)).toBeCloseTo(TRACKS.wheelHalf * 2);
  });
});
