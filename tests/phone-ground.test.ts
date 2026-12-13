import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phoneGround } from '../client/src/render/phone-ground-model.ts';

describe('GX-GROUND live-path curve', () => {
  it('stays off on Low, software, and the kill switch', () => {
    expect(phoneGround('low', false)).toBe(0);
    expect(phoneGround('high', true)).toBe(0);
    expect(phoneGround('ultra', false, false)).toBe(0);
  });

  it('is on for Medium and above', () => {
    expect(phoneGround('medium', false)).toBe(1);
    expect(phoneGround('high', false)).toBe(1);
    expect(phoneGround('ultra', false)).toBe(1);
  });
});

describe('GX-GROUND wiring', () => {
  const ground = readFileSync('client/src/render/phone-ground.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const runtime = readFileSync('client/src/render/gfx/runtime.ts', 'utf8');

  it('patches the live terrain shader, not a new pass or litter', () => {
    expect(ground).toContain('tfLand');
    expect(ground).toContain('cloudShade');
    expect(ground).toContain('moss');
    expect(ground).not.toContain('WebGLRenderTarget');
    expect(ground).not.toContain('InstancedMesh');
    expect(ground).toContain('uTfArt');
  });

  it('is hooked from main and has the off switch', () => {
    expect(main).toContain('syncPhoneGround(');
    expect(main).toContain('GROK:ground');
    expect(ground).toContain('groundart=0');
  });

  it('does not edit ChatGPT GraphicsArt or WORLD terrain paint', () => {
    expect(runtime).toContain('installTerrainArt');
    expect(ground).not.toContain('GroundCover');
  });
});
