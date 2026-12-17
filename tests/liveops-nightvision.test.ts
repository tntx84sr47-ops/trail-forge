import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { NV, blurWrap, clearK, halvingChain, lit, maxSpike, moonlight, nightK, nightvisionOff } from '../client/src/render/nightvision-model';
import { MOON, illum } from '../client/src/render/moon-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const NIGHT = 0.0; // midnight
const NOON = 0.5;

describe('LIVEOPS GFX-NIGHTVISION', () => {
  it('N1 moonlight follows the phase: full moon bright and silver, new moon dimmer and cooler, daylight untouched', () => {
    const full = moonlight(0.5, NIGHT, 'clear');
    const fresh = moonlight(0, NIGHT, 'clear');
    const quarter = moonlight(0.25, NIGHT, 'clear');
    expect(full.key).toBeGreaterThan(1);
    expect(fresh.key).toBeLessThan(0.7);
    // perceived brightness: the quarter moon sits much nearer new than full
    expect(quarter.key - fresh.key).toBeLessThan((full.key - fresh.key) * 0.5);
    // silver vs starlight: brighter and less saturated at full moon
    const sat = (c: number[]) => Math.max(...c) - Math.min(...c);
    expect(full.col[0] + full.col[1] + full.col[2]).toBeGreaterThan(fresh.col[0] + fresh.col[1] + fresh.col[2]);
    expect(sat(full.col)).toBeLessThan(sat(fresh.col));
    // the sky dome: brighter under a full moon, darker on a new-moon night (the real stars pop)
    expect(full.sky).toBeGreaterThan(1);
    expect(fresh.sky).toBeLessThan(0.8);
    // daylight: every multiplier is exactly 1
    const day = moonlight(0, NOON, 'clear');
    expect([day.key, day.amb, day.sky, day.k]).toEqual([1, 1, 1, 0]);
    expect(nightK(NIGHT)).toBe(1);
  });

  it('kid-safe: a new-moon night keeps ≥85% of the ambient light and ≥half the key light', () => {
    for (let a = 0; a <= 1; a += 0.05) {
      for (const w of ['clear', 'fog', 'rain', 'storm']) {
        const m = moonlight(a, NIGHT, w);
        expect(m.amb).toBeGreaterThanOrEqual(0.85);
        expect(m.key).toBeGreaterThanOrEqual(0.5);
        expect(m.key).toBeLessThanOrEqual(1.15);
      }
    }
  });

  it('under storm clouds the phase hardly matters and moon shadows fade', () => {
    expect(clearK('storm')).toBeLessThan(clearK('rain'));
    const sFull = moonlight(0.5, NIGHT, 'storm');
    const sNew = moonlight(0, NIGHT, 'storm');
    expect(Math.abs(sFull.key - sNew.key)).toBeLessThan(0.1);
    expect(sFull.key).toBeLessThan(0.75);
    expect(Math.abs(sFull.sky - sNew.sky)).toBeLessThan(0.1);
  });

  it('the phase is the GFX-MOON one (same month, same start, same lit fraction)', () => {
    for (const a of [0, 0.1, 0.25, 0.5, 0.8]) expect(lit(a)).toBeCloseTo(illum(a), 9);
    const src = read('render/nightvision.ts');
    expect(src).toContain(`MOON_SYNODIC = ${MOON.synodic}`);
    expect(src).toContain(`DAY_SEC = ${MOON.daySec}`);
    expect(src).toContain(`START_AGE = ${MOON.startAge}`);
  });

  it('N2 the panorama clean-up wipes star points but keeps the gradient', () => {
    expect(halvingChain(2048, 512)).toEqual([[1024, 256], [512, 128], [256, 64], [128, 32], [64, 16]]);
    expect(halvingChain(64, 16)).toEqual([]);
    const w = NV.grid[0], h = NV.grid[1];
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const b = 40 + y * 6; // the night gradient: brighter towards the horizon
        px.set([b / 3, b / 2, b, 255], i);
      }
    // a few 'stars'
    for (const [x, y] of [[5, 4], [30, 8], [63, 2], [0, 10]]) px.set([255, 255, 255, 255], (y! * w + x!) * 4);
    expect(maxSpike(px, w, h)).toBeGreaterThan(150);
    let out: Uint8ClampedArray = px;
    for (let i = 0; i < NV.blurPasses; i++) out = blurWrap(out, w, h);
    expect(maxSpike(out, w, h)).toBeLessThan(30);
    // the gradient survives: the bottom is still brighter than the top, far from any star
    const B = (x: number, y: number) => out[(y * w + x) * 4 + 2]!;
    expect(B(45, h - 1) - B(45, 0)).toBeGreaterThan(60);
    // alpha stays opaque; u wraps (the star at x = 0 bleeds into x = 63, no seam)
    expect(out[3]).toBe(255);
    expect(B(63, 10)).toBeGreaterThan(B(60, 10));
  });

  it('hooks: one update after sky.update, ?nightvision=0, ≤3 marked lines in main.ts, no extra draw', () => {
    expect(nightvisionOff('?nightvision=0')).toBe(true);
    expect(nightvisionOff('?nightvision=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => l.includes('GFX-NIGHTVISION'));
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.every((l) => l.includes('==== LIVEOPS ===='))).toBe(true);
    const iSky = main.indexOf('  sky.update(game.state.timeOfDay');
    const iNv = main.indexOf('nightVision.update(game.state)');
    expect(iSky).toBeGreaterThan(0);
    expect(iNv).toBeGreaterThan(iSky);
    expect(main.slice(iSky, iNv).split('\n').length).toBe(2);
    const src = read('render/nightvision.ts');
    expect(src).not.toMatch(/new THREE\.(Mesh|Points|Line|ShaderMaterial)/);
    expect(src).not.toMatch(/scene\.add/);
  });
});
