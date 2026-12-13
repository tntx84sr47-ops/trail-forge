import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  EMBER_COUNT,
  FLAME_CARDS,
  NEW_DRAWS,
  OLD_DRAWS,
  SMOKE_COUNT,
  emberAt,
  fireFxOff,
  particleSeeds,
  smokeAt,
  smokeLight,
} from '../client/src/render/campfire-fx-model';
import { addHabitatKeepOut, budgetPoints, outsideKeepOut } from '../client/src/render/habitat-budget';

const src = (p: string) => readFileSync(new URL(`../client/src/render/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-CAMPFIRE-FX', () => {
  it('seeds are deterministic, in [0,1) and different per salt', () => {
    const a = particleSeeds(EMBER_COUNT, 7), b = particleSeeds(EMBER_COUNT, 7), c = particleSeeds(EMBER_COUNT, 23);
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Array.from(a)).not.toEqual(Array.from(c));
    for (const v of a) expect(v >= 0 && v < 1).toBe(true);
    const mean = a.reduce((s, v) => s + v, 0) / a.length;
    expect(mean).toBeGreaterThan(0.35);
    expect(mean).toBeLessThan(0.65);
  });

  it('embers rise above the flame and die out (no pop at the end of a life)', () => {
    const s = particleSeeds(EMBER_COUNT, 7);
    let maxY = 0;
    for (let i = 0; i < EMBER_COUNT; i++) {
      for (let t = 0; t < 20; t += 0.05) {
        const e = emberAt(s, i, t);
        maxY = Math.max(maxY, e.y);
        expect(e.y).toBeGreaterThanOrEqual(0.3);
        expect(e.y).toBeLessThanOrEqual(3.31);
        expect(Math.hypot(e.x, e.z)).toBeLessThan(0.6);
        if (e.life > 0.97) expect(e.alpha).toBeLessThan(0.05); // fades to nothing before it wraps
        if (e.life < 0.005) expect(e.alpha).toBeLessThan(0.05); // and is born invisible
      }
    }
    expect(maxY).toBeGreaterThan(1.4); // sparks climb clearly above the 1.35 m flame
  });

  it('smoke starts above the flame, grows and fades in and out', () => {
    const s = particleSeeds(SMOKE_COUNT, 23);
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const born = smokeAt(s, i, 0);
      expect(born.y).toBeGreaterThanOrEqual(1.05);
      for (let t = 0; t < 60; t += 0.25) {
        const p = smokeAt(s, i, t);
        expect(p.size).toBeGreaterThanOrEqual(0.4);
        expect(p.size).toBeLessThanOrEqual(2.1);
        if (p.life < 0.01 || p.life > 0.97) expect(p.alpha).toBeLessThan(0.05);
      }
    }
  });

  it('smoke is grey by day and dark at night', () => {
    expect(smokeLight(2.55)).toBe(1);
    expect(smokeLight(0.7)).toBeLessThan(0.2);
    expect(smokeLight(0)).toBeGreaterThan(0.1);
  });

  it('flame cards are a body, two tongues and the hottest core; the fire is fewer draw objects than before', () => {
    expect(FLAME_CARDS).toHaveLength(4);
    const core = FLAME_CARDS[FLAME_CARDS.length - 1]!;
    expect(core[3]).toBe(Math.max(...FLAME_CARDS.map((c) => c[3])));
    for (const [, w, h] of FLAME_CARDS) expect(h).toBeGreaterThan(w * 0.9);
    expect(NEW_DRAWS).toBeLessThan(OLD_DRAWS);
  });

  it('?firefx=0 restores the old fire', () => {
    expect(fireFxOff('?firefx=0')).toBe(true);
    expect(fireFxOff('?gpu=1&firefx=0')).toBe(true);
    expect(fireFxOff('?firefx=01')).toBe(false);
    expect(fireFxOff('')).toBe(false);
  });

  it('the shaders use the same constants as the model', () => {
    const fx = src('campfire-fx.ts');
    expect(fx).toContain('fract(uTime*(.28 + aSeed.y*.22) + aSeed.x)'); // emberAt life
    expect(fx).toContain('.3 + life*(1.6 + aSeed.y*1.4)'); // emberAt height
    expect(fx).toContain('fract(uTime*(.085 + aSeed.y*.05) + aSeed.x)'); // smokeAt life
    expect(fx).toContain('1.05 + life*3.8'); // smokeAt height
    expect(fx).toContain('(.4 + life*1.7)'); // smokeAt size
    expect(fx).toContain("m.name = 'flame'"); // main.ts drives the light flicker + screen glow from 'flame'
    expect(fx).toMatch(/castShadow = false/);
  });

  it('camp.ts wires it with marked LIVEOPS lines only', () => {
    const camp = src('camp.ts');
    const lines = camp.split('\n').filter((l) => l.includes('campfire-fx') || l.includes('upgradeCampfire'));
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(l).toContain('// ==== LIVEOPS ==== GFX-CAMPFIRE-FX');
    expect(camp.indexOf('upgradeCampfire(fire)')).toBeGreaterThan(camp.indexOf('fire.add(flame, glow)'));
  });

  it('habitat plants keep out of the fire pit, the rest of the patch is untouched', () => {
    addHabitatKeepOut(100, 200, 0.95);
    addHabitatKeepOut(100, 200, 0.95); // idempotent
    expect(outsideKeepOut({ x: 100.4, z: 200 })).toBe(false);
    expect(outsideKeepOut({ x: 101, z: 200 })).toBe(true);
    expect(outsideKeepOut({})).toBe(true);
    const pts = [
      { kind: 'bunchgrass', x: 100.2, z: 200.1 },
      { kind: 'bunchgrass', x: 103, z: 200 },
      { kind: 'fern', x: 99.5, z: 199.8 },
    ];
    const kept = budgetPoints(pts, 'high', () => ({ getAttribute: () => ({ count: 189 }) }));
    expect(kept.map((p) => p.x)).toEqual([103]);
  });
});
