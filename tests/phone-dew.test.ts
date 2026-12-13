import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dawnDewGate, phoneDew } from '../client/src/render/phone-dew-model.ts';

describe('GX-DEW dawn curve', () => {
  it('stays off on Low, software, and the kill switch', () => {
    expect(phoneDew('low', false, 0.25, 0)).toBe(0);
    expect(phoneDew('high', true, 0.25, 1)).toBe(0);
    expect(phoneDew('ultra', false, 0.25, 1, false)).toBe(0);
  });

  it('peaks at dawn, is gone at noon, and lifts with leftover wet', () => {
    expect(dawnDewGate(0.25)).toBeCloseTo(1, 5);
    expect(dawnDewGate(0.45)).toBe(0);
    expect(dawnDewGate(0.1)).toBe(0);
    const dry = phoneDew('high', false, 0.25, 0);
    const wet = phoneDew('high', false, 0.25, 1);
    expect(dry).toBeGreaterThan(0.4);
    expect(wet).toBeGreaterThan(dry);
    expect(phoneDew('high', false, 0.5, 1)).toBe(0);
    expect(phoneDew('medium', false, 0.25, 0)).toBeGreaterThan(0);
    expect(phoneDew('medium', false, 0.25, 0)).toBeLessThan(dry);
  });
});

describe('GX-DEW wiring', () => {
  const wind = readFileSync('client/src/render/wind.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');

  it('adds dew in the existing wind shader, not a new pass', () => {
    expect(wind).toContain('tfDew');
    expect(wind).toContain('dewSpark');
    expect(wind).not.toContain('WebGLRenderTarget');
    expect(wind).not.toContain('InstancedMesh');
  });

  it('is hooked from main and has the off switch', () => {
    expect(main).toContain('setDew(');
    expect(main).toContain('GROK:dew');
    expect(wind).toContain('dew=0');
  });
});
