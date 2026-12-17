import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FL, farLights, farlightsOff, glowK, hoursAfterSunset, lampColor, litK, ringK, sunSin, weatherK } from '../client/src/render/farlights-model';
import { RINGS, ridgeHeight } from '../client/src/render/horizon-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const SEED = 4242, RA = -2.2;
const L = farLights(SEED, RA);
const windows = L.filter((l) => !l.glow);
const share = (tod: number) => windows.filter((l) => litK(l, tod) > 0.5).length / windows.length;

describe('LIVEOPS GFX-FARLIGHTS', () => {
  it('F1 deterministic per world, hamlets + lone farms on the horizon bands, never on the snowy tops', () => {
    expect(farLights(SEED, RA)).toEqual(L);
    expect(farLights(SEED + 1, RA)).not.toEqual(L);
    const hamlets = new Set(windows.filter((l) => l.hamlet >= 0).map((l) => l.hamlet));
    expect(hamlets.size).toBe(FL.hamlets);
    expect(windows.filter((l) => l.hamlet < 0).length).toBe(FL.lone + FL.rangeFarms);
    for (const l of L) {
      const ring = RINGS[l.ring]!;
      expect(l.r).toBe(ring.radius - FL.inset); // just in front of its band
      const crest = ridgeHeight(SEED, l.ring, l.ang, RA);
      expect(l.y).toBeLessThanOrEqual(crest * FL.fHi + 1e-9);
      expect(l.y).toBeGreaterThan(0);
      expect(l.y).toBeLessThan(ring.snowAbove); // no window in the snow
    }
    // a hamlet keeps together (one village, not a scatter)
    const h0 = windows.filter((l) => l.hamlet === 0);
    for (const l of h0) expect(Math.abs(l.ang - h0[0]!.ang)).toBeLessThan(FL.spreadAng * 2 + 1e-9);
    // big hamlets have one glow each
    expect(L.filter((l) => l.glow).length).toBeGreaterThan(0);
  });

  it('F2 the evening: none by day, they come on at dusk, most go out by bedtime, some burn all night, early risers before dawn', () => {
    expect(share(0.5)).toBe(0); // noon
    expect(share(0.3)).toBe(0); // morning sun
    expect(share(0.745)).toBeLessThan(share(0.8)); // still coming on at sunset
    expect(share(0.8)).toBeGreaterThan(0.95); // early evening: nearly all
    expect(share(0.0)).toBeLessThan(0.5); // midnight: most asleep
    expect(share(0.0)).toBeGreaterThan(0.1); // but not all
    const deep = share(0.18); // ~4 a.m.
    const early = share(0.235); // just before sunrise
    expect(early).toBeGreaterThan(deep);
    expect(hoursAfterSunset(0.75)).toBeCloseTo(0);
    expect(hoursAfterSunset(0.25)).toBeCloseTo(12);
    expect(sunSin(0.75)).toBeCloseTo(0);
    for (const l of L) for (let t = 0; t < 1; t += 0.01) expect(Number.isFinite(litK(l, t))).toBe(true);
  });

  it('F3 warm lamp colours, the air and the weather', () => {
    const c0 = lampColor(0), c1 = lampColor(1);
    expect(c0[0]).toBe(1);
    expect(c0[2]).toBeLessThan(c0[1]); // orange, not white
    expect(c1[1]).toBeGreaterThan(c0[1]);
    expect(weatherK('fog')).toBe(0);
    expect(weatherK('storm')).toBeLessThan(weatherK('rain'));
    expect(weatherK('clear')).toBe(1);
    expect(ringK(2)).toBeLessThan(ringK(1));
    expect(ringK(1)).toBeLessThan(ringK(0));
    expect(glowK(0)).toBe(0);
    expect(glowK(1)).toBeCloseTo(FL.glowA);
    expect(farlightsOff('?farlights=0')).toBe(true);
    expect(farlightsOff('?x=0')).toBe(false);
  });

  it('hooks: ≤3 marked lines in main.ts after horizon.update, 1 draw, reads the horizon without editing it', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => l.includes('GFX-FARLIGHTS'));
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.every((l) => l.includes('==== LIVEOPS ===='))).toBe(true);
    expect(main.indexOf('farLights.update(game.state, horizon.info')).toBeGreaterThan(main.indexOf('horizon.update(game, camRig.camera.position)'));
    const src = read('render/farlights.ts');
    expect(src.match(/new THREE\.(Points|Mesh|LineSegments)\(/g)).toHaveLength(1);
    expect(src).toContain('pts.renderOrder = 2');
    expect(read('render/horizon.ts')).not.toContain('FARLIGHTS');
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
  });
});
