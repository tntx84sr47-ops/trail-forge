import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phoneWater } from '../client/src/render/phone-water-model.ts';

describe('GX-WATER live-path curve', () => {
  it('stays off on Low, software, and the kill switch', () => {
    expect(phoneWater('low', false)).toBe(0);
    expect(phoneWater('high', true)).toBe(0);
    expect(phoneWater('ultra', false, false)).toBe(0);
  });

  it('is on for Medium and above', () => {
    expect(phoneWater('medium', false)).toBe(1);
    expect(phoneWater('high', false)).toBe(1);
    expect(phoneWater('ultra', false)).toBe(1);
  });
});

describe('GX-WATER wiring', () => {
  const water = readFileSync('client/src/render/phone-water.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const runtime = readFileSync('client/src/render/gfx/runtime.ts', 'utf8');

  it('patches the live lake shader, not a new pass or litter', () => {
    expect(water).toContain('tfWater');
    expect(water).toContain('caustic');
    expect(water).toContain('water-surface');
    expect(water).not.toContain('WebGLRenderTarget');
    expect(water).not.toContain('InstancedMesh');
    expect(water).toContain('uTfArt');
  });

  it('is hooked from main and has the off switch', () => {
    expect(main).toContain('syncPhoneWater(');
    expect(main).toContain('GROK:water');
    expect(water).toContain('waterart=0');
  });

  it('does not edit ChatGPT GraphicsArt or WORLD terrain water', () => {
    expect(runtime).toContain('installWaterArt');
    expect(water).not.toContain('GroundCover');
  });
});
