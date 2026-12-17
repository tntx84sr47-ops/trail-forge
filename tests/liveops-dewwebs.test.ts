import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DW, WEB_GLSL, type WebGround, dewK, dewwebsOff, glintK, hoursFromSunrise, webs, wetStep } from '../client/src/render/dewwebs-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const todAt = (h: number) => 0.25 + h / 24; // hours from sunrise → game clock
const flat: WebGround = { height: () => 10, ok: () => true, density: () => 0.2, keep: [] };

describe('LIVEOPS GFX-DEWWEBS', () => {
  it('D1 dew by the clock: the dawn peak, a faint dry day, the evening dew, none at night', () => {
    expect(hoursFromSunrise(0.25)).toBeCloseTo(0, 9);
    expect(hoursFromSunrise(0.2)).toBeCloseTo(-1.2, 9);
    expect(dewK(todAt(0.5), 'clear')).toBeCloseTo(1, 6);
    expect(dewK(todAt(1.4), 'clear')).toBeGreaterThan(0.95);
    expect(dewK(todAt(2.25), 'clear')).toBeLessThan(0.7);
    expect(dewK(todAt(6), 'clear')).toBeCloseTo(DW.dayK, 6); // midday: only a faint silk glint
    expect(dewK(todAt(11.6), 'clear')).toBeGreaterThan(DW.dayK * 2); // the evening dew
    expect(dewK(0, 'clear')).toBe(0); // midnight
    expect(dewK(todAt(-3), 'fog')).toBe(0); // the dark before dawn: nothing lights them
    expect(dewK(todAt(-0.75), 'clear')).toBeGreaterThan(0.2); // the pre-dawn twilight: they appear
    expect(dewK(todAt(-0.75), 'clear')).toBeLessThan(dewK(todAt(-0.2), 'clear'));
  });

  it('D2 the weather: a storm tears them, fog soaks them, rain beads them, and the wet lingers after the rain', () => {
    expect(dewK(todAt(0.5), 'storm')).toBe(0);
    expect(dewK(todAt(6), 'fog')).toBeGreaterThan(0.9);
    expect(dewK(todAt(6), 'rain')).toBeGreaterThan(0.7);
    let w = 0;
    for (let i = 0; i < 30; i++) w = wetStep(w, 'rain', 0.5);
    expect(w).toBe(1);
    const half = (DW.wetHalfH / 24) * DW.daySec; // real seconds for wetHalfH game hours
    expect(wetStep(1, 'clear', half)).toBeCloseTo(0.5, 6);
    expect(dewK(todAt(6), 'clear', 1)).toBeGreaterThan(0.8); // a sunny midday right after the rain
    expect(dewK(todAt(6), 'clear', wetStep(1, 'clear', half * 6))).toBeCloseTo(DW.dayK, 1);
  });

  it('D3 they blaze toward a low sun and barely show with the sun at your back', () => {
    const sun = [Math.cos(0.1), Math.sin(0.1), 0];
    const toward = glintK([1, -0.05, 0], sun), away = glintK([-1, -0.05, 0], sun), side = glintK([0, -0.05, 1], sun);
    expect(toward).toBeGreaterThan(1.6);
    expect(away).toBeLessThan(0.45);
    expect(side).toBeGreaterThan(away);
    expect(side).toBeLessThan(toward);
    expect(glintK([1, 0, 0], [1, -0.2, 0].map((v) => v / Math.hypot(1, 0.2)))).toBeCloseTo(0.22, 3); // sun down: the sky's soft light only
  });

  it('D4 the webs: deterministic world cells, nearest first, the right size and height, the same web as you walk past', () => {
    const a = webs(42, 100, -50, flat);
    expect(webs(42, 100, -50, flat)).toEqual(a);
    expect(a.length).toBeGreaterThan(10);
    expect(a.length).toBeLessThanOrEqual(DW.max);
    for (let i = 1; i < a.length; i++) expect(a[i]!.d).toBeGreaterThanOrEqual(a[i - 1]!.d);
    for (const w of a) {
      expect(w.d).toBeLessThanOrEqual(DW.reach);
      expect(w.r * 2).toBeGreaterThanOrEqual(0.25);
      expect(w.r * 2).toBeLessThanOrEqual(0.4);
      expect(w.y - 10).toBeGreaterThanOrEqual(DW.hLo);
      expect(w.y - 10).toBeLessThanOrEqual(DW.hHi);
      expect(Math.abs(w.tilt)).toBeLessThanOrEqual(0.25);
    }
    const b = webs(42, 103, -48, flat); // two steps on: the webs near both spots are the same webs
    const near = a.filter((w) => Math.hypot(w.x - 103, w.z + 48) < 10);
    for (const w of near) expect(b.some((v) => v.x === w.x && v.z === w.z && v.r === w.r)).toBe(true);
    expect(webs(7, 100, -50, flat)).not.toEqual(a); // another world, other webs
    // the share of cells with a web
    const wide = webs(42, 0, 0, flat, 400);
    expect(wide.length).toBe(DW.max);
  });

  it('D5 never on roads, water or villages, in deep woods, on steep ground or in kept circles', () => {
    const none = (g: Partial<WebGround>) => webs(42, 100, -50, { ...flat, ...g }).length;
    expect(none({ ok: () => false })).toBe(0);
    expect(none({ density: () => 0.9 })).toBe(0);
    expect(none({ height: (x) => x * 0.8 })).toBe(0); // a 40° slope
    expect(none({ keep: [{ x: 100, z: -50, r: 40 }] })).toBe(0);
    const half = webs(42, 100, -50, { ...flat, ok: (x) => x > 100 });
    expect(half.length).toBeGreaterThan(3);
    for (const w of half) expect(w.x).toBeGreaterThan(100);
  });

  it('D6 one hooked draw: 3 marked lines, ?dewwebs=0, none on Low, additive without depth write; GLSL safe', () => {
    expect(dewwebsOff('?dewwebs=0')).toBe(true);
    expect(dewwebsOff('?dewwebs=1')).toBe(false);
    const main = read('main.ts');
    expect(main.split('\n').filter((l) => /GFX-DEWWEBS/.test(l))).toHaveLength(3);
    for (const l of main.split('\n').filter((x) => /GFX-DEWWEBS/.test(x))) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    const src = read('render/dewwebs.ts');
    expect(src).toMatch(/AdditiveBlending/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/quality !== 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    for (const g of [WEB_GLSL, src]) expect(g).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
  });
});
