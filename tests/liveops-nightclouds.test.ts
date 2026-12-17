import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DENSITY_GLSL, NC, bodyColor, coverFor, deckUv, density, driftSpeed, horizonK, moonVisible, nightK, nightcloudsOff, sampleWrap, showK, threshold, tileNoise, weatherLight,
} from '../client/src/render/nightclouds-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const field = tileNoise();
const n = NC.tex;

describe('LIVEOPS GFX-NIGHTCLOUDS', () => {
  it('the noise tile is seamless, deterministic and spans 0..1', () => {
    expect(tileNoise()).toEqual(field);
    let lo = 1, hi = 0;
    for (const v of field) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    expect(lo).toBeCloseTo(0, 5);
    expect(hi).toBeCloseTo(1, 5);
    // wrapped lookup: u and u + 1 are the same place; the seam is no steeper than the inside
    expect(sampleWrap(field, n, 0.3, 0.6)).toBeCloseTo(sampleWrap(field, n, 1.3, -0.4), 6);
    let seam = 0, inner = 0;
    for (let y = 0; y < n; y++) {
      seam = Math.max(seam, Math.abs(field[y * n]! - field[y * n + n - 1]!));
      inner = Math.max(inner, Math.abs(field[y * n + 64]! - field[y * n + 63]!));
    }
    expect(seam).toBeLessThan(inner * 1.6 + 0.02);
  });

  it('C2 coverage follows the weather: few on a clear night, near overcast in rain', () => {
    const share = (cover: number) => {
      const t = threshold(field, n, cover);
      let s = 0, k = 0;
      for (let i = 0; i < 40; i++)
        for (let j = 0; j < 40; j++) {
          const az = (i / 40) * Math.PI * 2, y = 0.25 + (j / 40) * 0.7, r = Math.sqrt(1 - y * y);
          s += density(field, n, [Math.cos(az) * r, y, Math.sin(az) * r], [0.1, 0.2], t);
          k++;
        }
      return s / k;
    };
    const clear = share(coverFor('clear')), fog = share(coverFor('fog')), rain = share(coverFor('rain')), storm = share(coverFor('storm'));
    expect(clear).toBeGreaterThan(0.08);
    expect(clear).toBeLessThan(0.4);
    expect(fog).toBeGreaterThan(clear);
    expect(rain).toBeGreaterThan(0.6);
    expect(storm).toBeGreaterThanOrEqual(rain);
    expect(coverFor(undefined)).toBe(NC.cover.clear);
  });

  it('C1 the cloud deck: perspective towards the horizon, faded at it, none below', () => {
    const hi = deckUv([0, 1, 0], [0, 0]), lo = deckUv([0.98, 0.2, 0], [0, 0]);
    expect(Math.abs(hi[0])).toBeLessThan(1e-9);
    expect(lo[0]).toBeGreaterThan(0.7); // far along the deck
    expect(horizonK(0)).toBe(0);
    expect(horizonK(0.3)).toBe(1);
    const t = threshold(field, n, 1);
    expect(density(field, n, [1, -0.1, 0], [0, 0], t)).toBe(0);
  });

  it('C3 the light: dark silhouettes at new moon, moonlit grey at full, rose at dusk, darker in rain', () => {
    const lum = (c: number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    const fresh = bodyColor(0, 0.9), full = bodyColor(1, 0.9), dusk = bodyColor(0, 0.76);
    expect(lum(fresh)).toBeLessThan(0.06);
    expect(lum(full)).toBeGreaterThan(lum(fresh) * 5);
    expect(dusk[0]).toBeGreaterThan(dusk[2]); // a rose tint
    expect(nightK(0.9)).toBe(1);
    expect(weatherLight('storm')).toBeLessThan(weatherLight('rain'));
    expect(weatherLight('clear')).toBe(1);
  });

  it('shows only from the moment the painted day clouds fade (sun height .12) to dawn; never at noon', () => {
    expect(showK(0.5)).toBe(0);
    expect(showK(0)).toBe(1);
    expect(showK(0.76)).toBe(1); // just after sunset
    const s = (tod: number) => Math.sin((tod - 0.25) * Math.PI * 2);
    for (let tod = 0; tod < 1; tod += 0.01) if (s(tod) > 0.14) expect(showK(tod)).toBe(0);
  });

  it('C4 a cloud over the moon dims it; the wind speeds the drift', () => {
    expect(moonVisible(0)).toBe(1);
    expect(moonVisible(1)).toBeCloseTo(1 - NC.moonDim);
    expect(driftSpeed(1)).toBeGreaterThan(driftSpeed(0) * 3);
  });

  it('the GLSL density is the JS density (same constants), hooks and budget', () => {
    expect(DENSITY_GLSL).toContain(`${NC.deckScale}/(max(d.y, 0.0) + ${NC.deckLift})`);
    expect(DENSITY_GLSL).toContain(`*${NC.detailScale} + vec2(0.37, 0.71)`);
    expect(DENSITY_GLSL).toContain('smoothstep(0.02, 0.14, d.y)');
    expect(nightcloudsOff('?nightclouds=0')).toBe(true);
    expect(nightcloudsOff('?a=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => l.includes('GFX-NIGHTCLOUDS'));
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.every((l) => l.includes('==== LIVEOPS ===='))).toBe(true);
    // after moon.update, which sets the disc's uFade fresh each frame
    expect(main.indexOf('nightclouds.update(')).toBeGreaterThan(main.indexOf('moon.update(game.state)'));
    const src = read('render/nightclouds.ts');
    expect(src.match(/new THREE\.(Mesh|Points|LineSegments)\(/g)).toHaveLength(1);
    expect(src).toContain("st.quality === 'low' ? 0");
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
  });
});
