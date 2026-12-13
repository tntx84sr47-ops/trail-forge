import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phoneLeaf } from '../client/src/render/phone-leaf-model.ts';

const noon = { night: 0, gold: 0, gloom: 0 };
const gold = { night: 0.04, gold: 1, gloom: 0 };
const night = { night: 1, gold: 0, gloom: 0 };
const storm = { night: 0, gold: 0, gloom: 1 };

describe('GX-LEAF transmission curve', () => {
  it('stays off on Low, software, and the kill switch', () => {
    expect(phoneLeaf('low', false, noon)).toBe(0);
    expect(phoneLeaf('high', true, noon)).toBe(0);
    expect(phoneLeaf('ultra', false, gold, false)).toBe(0);
  });

  it('grows with the tier, warms at golden hour, and quiets at night and in a storm', () => {
    const med = phoneLeaf('medium', false, noon);
    const high = phoneLeaf('high', false, noon);
    const ultra = phoneLeaf('ultra', false, noon);
    expect(med).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(med);
    expect(ultra).toBeGreaterThan(high);
    expect(high).toBeLessThanOrEqual(0.48);
    expect(phoneLeaf('high', false, gold)).toBeGreaterThan(high);
    expect(phoneLeaf('high', false, night)).toBeLessThan(high);
    expect(phoneLeaf('high', false, storm)).toBeLessThan(high);
  });

  it('locks the high-noon number (live path, no bloom)', () => {
    expect(phoneLeaf('high', false, noon)).toBeCloseTo(0.32, 5);
  });
});

describe('GX-LEAF wiring', () => {
  const wind = readFileSync('client/src/render/wind.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');

  it('adds transmission in the existing wind shader, not a new pass', () => {
    expect(wind).toContain('totalEmissiveRadiance');
    expect(wind).toContain('TF_LEAF');
    expect(wind).toContain('tfLeafSun');
    expect(wind).not.toContain('WebGLRenderTarget');
    expect(wind).not.toContain('InstancedMesh');
  });

  it('is hooked from main and has the off switch', () => {
    expect(main).toContain('setLeafGlow(');
    expect(main).toContain('GROK:leaf');
    expect(wind).toContain('leaf=0');
  });
});
