import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FW, billows, distFade, driftSpeed, fogwalkOff, look, place } from '../client/src/render/fogwalk-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-FOGWALK', () => {
  it('W1 the billows: deterministic, sizes in range, spread over the whole box', () => {
    const a = billows(FW.countHi);
    expect(billows(FW.countHi)).toEqual(a);
    for (const b of a) {
      expect(b.w).toBeGreaterThanOrEqual(FW.wLo);
      expect(b.w).toBeLessThanOrEqual(FW.wHi);
      expect(b.h).toBeGreaterThanOrEqual(FW.hLo);
      expect(b.h).toBeLessThanOrEqual(FW.hHi);
    }
    const q = [0, 0, 0, 0];
    for (const b of a) q[(b.bx < FW.box / 2 ? 0 : 1) + (b.bz < FW.box / 2 ? 0 : 2)]!++;
    for (const c of q) expect(c).toBeGreaterThan(FW.countHi / 8);
  });

  it('W2 they stay in the box round the camera, drift downwind (east) and wrap without popping in', () => {
    const b = billows(FW.countHi)[7]!;
    for (const [cx, cz, dr] of [[0, 0, 0], [500, -300, 13], [-77.7, 12.3, 4000]] as const) {
      const p = place(b, dr, cx, cz);
      expect(Math.abs(p.x - cx)).toBeLessThanOrEqual(FW.box / 2);
      expect(Math.abs(p.z - cz)).toBeLessThanOrEqual(FW.box / 2);
    }
    const p0 = place(b, 0, 1000, 1000), p1 = place(b, 1, 1000, 1000);
    if (Math.abs(p1.x - p0.x) < 2) expect(p1.x - p0.x).toBeCloseTo(1, 6); // a metre east (unless it just wrapped)
    // where it wraps (the box's edge, ≥ box/2 from the camera) it is already faded out
    expect(FW.box / 2).toBeGreaterThan(FW.reach);
    expect(distFade(FW.reach)).toBe(0);
    expect(distFade(FW.box / 2)).toBe(0);
  });

  it('W3 never a wall on the screen: gone near the camera, full in the middle distance', () => {
    expect(distFade(0)).toBe(0);
    expect(distFade(FW.nearLo)).toBe(0);
    expect(distFade(15)).toBe(1);
    expect(distFade(FW.nearHi)).toBe(1);
    expect(distFade((FW.fadeLo + FW.reach) / 2)).toBeGreaterThan(0);
    expect(distFade((FW.fadeLo + FW.reach) / 2)).toBeLessThan(1);
    expect(FW.nearLo).toBeGreaterThan(3); // the third-person camera sits a few metres behind the hero
  });

  it('W4 fog gives thick tall billows, the dawn mist thin low ones; the wind drives them', () => {
    expect(look(1, 0)).toEqual({ alpha: FW.alphaFog, hk: 1 });
    expect(look(0, 1)).toEqual({ alpha: FW.alphaMist, hk: FW.mistH });
    expect(look(0, 0).alpha).toBe(0);
    expect(FW.alphaMist).toBeLessThan(FW.alphaFog);
    expect(driftSpeed(0)).toBeCloseTo(FW.driftLo, 9);
    expect(driftSpeed(1)).toBeCloseTo(FW.driftHi, 9);
    expect(driftSpeed(0.5)).toBeGreaterThan(driftSpeed(0.2));
  });

  it('W5 one hooked draw: 3 marked lines after GFX-FOGSKY, ?fogwalk=0, none on Low; the night clouds hide under the fog veil', () => {
    expect(fogwalkOff('?fogwalk=0')).toBe(true);
    expect(fogwalkOff('?fogwalk=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-FOGWALK/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('fogWalk.update(')).toBeGreaterThan(main.indexOf('fogSky.update('));
    const src = read('render/fogwalk.ts');
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/#include <colorspace_fragment>/);
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    expect(src.slice(f0, src.indexOf('}`;', f0))).not.toMatch(/`/);
    expect(read('render/fogsky.ts')).toMatch(/getObjectByName\('nightclouds'\)/);
  });
});
