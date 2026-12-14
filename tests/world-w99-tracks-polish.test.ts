/* WORLD W99 TRACKS-POLISH: a rabbit hops (paired hind prints) and fresh tracks read «fresh». Pure, no three, no i18n. */
import { describe, expect, it } from 'vitest';
import { GAIT, sidePair, startWalker, stepWalker, wheelPair, TRACKS } from '../client/src/render/world2/snow-tracks-model.ts';
import { WHOSE, freshTracks } from '../client/src/render/world2/tracks-store.ts';

describe('W99 tracks polish', () => {
  it('a hopping rabbit lands on its line (no left / right alternation); the pair goes either side of it', () => {
    const g = GAIT.rabbit!;
    expect(g.hop).toBe(true);
    const w = startWalker(0, 0);
    const pts: { x: number; z: number; yaw: number }[] = [];
    for (let z = 0.05; z <= 6; z += 0.05) {
      const p = stepWalker(w, 0, z, g.kind, g);
      if (p) pts.push(p);
    }
    expect(pts.length).toBeGreaterThan(5);
    for (const p of pts) expect(Math.abs(p.x)).toBeLessThan(1e-9);
    const [a, b] = sidePair(pts[0]!.x, pts[0]!.z, pts[0]!.yaw, g.side);
    expect(a.z).toBeCloseTo(b.z); // side by side, across the way it goes
    expect(Math.abs(a.x - b.x)).toBeCloseTo(2 * g.side);
  });

  it('walkers still alternate (fox, deer); wheelPair is sidePair at the wheel half-track', () => {
    for (const k of ['fox', 'deer']) {
      const g = GAIT[k]!;
      expect(g.hop).toBeFalsy();
      const w = startWalker(0, 0);
      const xs: number[] = [];
      for (let z = 0.05; z <= 5; z += 0.05) { const p = stepWalker(w, 0, z, g.kind, g); if (p) xs.push(Math.sign(p.x)); }
      expect(new Set(xs).size).toBe(2);
    }
    expect(wheelPair(1, 2, 0.3)).toEqual(sidePair(1, 2, 0.3, TRACKS.wheelHalf));
  });

  it('tracks under WHOSE.freshS seconds are fresh', () => {
    expect(freshTracks(0)).toBe(true);
    expect(freshTracks(WHOSE.freshS - 0.1)).toBe(true);
    expect(freshTracks(WHOSE.freshS)).toBe(false);
    expect(WHOSE.freshS).toBeLessThan(TRACKS.holdS);
  });
});
