import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BANK_MUD,
  isRapid,
  phoneFlow,
  riverDepthM,
  ribbonSlope,
} from '../client/src/render/phone-flow-model.ts';

describe('GX-FLOW curves', () => {
  it('stays off on Low, software, and ?flow=0', () => {
    expect(phoneFlow('low', false, '')).toBe(0);
    expect(phoneFlow('high', true, '')).toBe(0);
    expect(phoneFlow('high', false, '?flow=0')).toBe(0);
    expect(phoneFlow('medium', false, '')).toBe(1);
    expect(phoneFlow('high', false, '')).toBe(1);
  });

  it('matches GFX-GROUND #1524 bank mud and river depth/rapids', () => {
    expect(BANK_MUD).toEqual({ r: 0.3, g: 0.22, b: 0.14 });
    expect(riverDepthM(0, 4)).toBeCloseTo(2.2, 5);
    expect(riverDepthM(1, 4)).toBe(0);
    expect(ribbonSlope(0.5, 8)).toBeCloseTo(0.0625, 5);
    expect(isRapid(0.8, 8)).toBe(true);
    expect(isRapid(0.1, 8)).toBe(false);
  });
});

describe('GX-FLOW wiring', () => {
  const flow = readFileSync('client/src/render/phone-flow.ts', 'utf8');
  const water = readFileSync('client/src/render/phone-water.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const terrain = readFileSync('client/src/render/terrain.ts', 'utf8');
  const rivers = readFileSync('client/src/render/world2/rivers-mesh.ts', 'utf8');
  const sky = readFileSync('client/src/render/sky.ts', 'utf8');

  it('hooks from existing GROK:water, does not edit WORLD terrain/rivers or sky', () => {
    expect(water).toContain('syncPhoneFlow');
    expect(flow).toContain('flow=0');
    expect(flow).toContain('world2-rivers');
    expect(flow).toContain('0.30, 0.22, 0.14');
    expect(main).not.toContain('GROK:flow');
    expect(main).not.toContain('syncPhoneFlow');
    expect(terrain).not.toContain('tfFlow');
    expect(rivers).not.toContain('tfFlow');
    expect(sky).not.toContain('tfFlow');
  });
});
