// C-B1g: a creature waiting its turn glances at the pack-mate that is biting (client/src/combat/glance.ts, pure).
import { describe, it, expect } from 'vitest';
import { CYCLE, GLANCE_MAX, Glances, LOOK_FRAC, LOOK_RANGE, biterBearing, type GlanceMob } from '../client/src/combat/glance.ts';

// a waiting wolf at the origin facing +z (yaw 0) toward the hero; the biter stands 3 m to its right-front
const waiter = (o: Partial<GlanceMob> = {}): GlanceMob => ({ uid: 'w0', x: 0, z: 0, yaw: 0, mode: 'approach', target: 'p1', wt: 1, ...o });
const biter = (o: Partial<GlanceMob> = {}): GlanceMob => ({ uid: 'w1', x: 2, z: 2, yaw: 0, mode: 'telegraph', target: 'p1', ...o });

describe('C-B1g glance at the biter', () => {
  it('bearing: the nearest pack-mate in telegraph / attack on the same target, relative to the facing', () => {
    expect(biterBearing(waiter(), [waiter(), biter()])).toBeCloseTo(Math.PI / 4, 6);
    expect(biterBearing(waiter({ yaw: Math.PI / 4 }), [biter()])).toBeCloseTo(0, 6);
    expect(biterBearing(waiter(), [biter({ x: -3, z: 0, mode: 'attack' })])).toBeCloseTo(-Math.PI / 2, 6);
    // not a biter: another target, not winding up, or too far
    expect(biterBearing(waiter(), [biter({ target: 'p2' })])).toBeNull();
    expect(biterBearing(waiter(), [biter({ mode: 'approach' })])).toBeNull();
    expect(biterBearing(waiter(), [biter({ x: LOOK_RANGE, z: 1 })])).toBeNull();
    expect(biterBearing(waiter({ target: null }), [biter()])).toBeNull();
    // two biters: the nearer one
    expect(biterBearing(waiter(), [biter({ x: 0, z: 6 }), biter({ uid: 'w2', x: 1, z: 0 })])).toBeCloseTo(Math.PI / 2, 6);
  });

  it('a waiting wolf turns toward the biter for part of each cycle (capped at GLANCE_MAX), then back', () => {
    const g = new Glances();
    const dt = 1 / 30;
    const mobs = [waiter(), biter({ x: 3, z: 0.5 })]; // ~80° to the right: capped
    let peak = 0;
    let low = Infinity;
    let lookFrames = 0;
    const N = Math.round((3 * CYCLE) / dt);
    for (let i = 0; i < N; i++) {
      g.tick(mobs, dt);
      const y = g.get('w0');
      peak = Math.max(peak, y);
      if (i > N / 3) low = Math.min(low, y);
      if (y > GLANCE_MAX * 0.8) lookFrames++;
    }
    expect(peak).toBeLessThanOrEqual(GLANCE_MAX + 1e-9);
    expect(peak).toBeGreaterThan(GLANCE_MAX * 0.9); // really looks over
    expect(low).toBeLessThan(0.1); // and back at the hero between looks
    const frac = lookFrames / N;
    expect(frac).toBeGreaterThan(LOOK_FRAC * 0.4);
    expect(frac).toBeLessThan(LOOK_FRAC + 0.1);
    expect(g.get('w1')).toBe(0); // the biter itself does not glance
  });

  it('the glance eases (no snap) and fades when the wolf stops waiting or the biter is done', () => {
    const g = new Glances();
    const dt = 1 / 30;
    const mobs = [waiter({ uid: 'a' }), biter({ x: 3, z: 0.5 })];
    let prev = 0;
    let maxStep = 0;
    for (let i = 0; i < 120; i++) {
      g.tick(mobs, dt);
      maxStep = Math.max(maxStep, Math.abs(g.get('a') - prev));
      prev = g.get('a');
    }
    expect(maxStep).toBeLessThan(0.1); // at most ~0.1 rad per frame at 30 fps
    mobs[0] = { ...mobs[0]!, wt: undefined };
    for (let i = 0; i < 60; i++) g.tick(mobs, dt);
    expect(Math.abs(g.get('a'))).toBeLessThan(0.01);
    g.tick([], dt);
    expect(g.get('a')).toBe(0);
  });
});
