import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  foliageWindKey,
  leafOptOut,
  leafSoftware,
  leafSunHeight,
  leafTransmission,
} from '../client/src/render/leaf-transmission-model.ts';

const on = { soft: false, saver: false, day: 1, rain: 0, enabled: true };

describe('GX-LEAF transmission curve', () => {
  it('stays off on Low, software, battery saver, and ?leaf=0', () => {
    expect(leafTransmission('low', on)).toEqual({ gain: 0 });
    expect(leafTransmission('high', { ...on, soft: true })).toEqual({ gain: 0 });
    expect(leafTransmission('ultra', { ...on, saver: true })).toEqual({ gain: 0 });
    expect(leafTransmission('high', { ...on, enabled: false })).toEqual({ gain: 0 });
    expect(leafTransmission('medium', { ...on, day: 0 })).toEqual({ gain: 0 });
  });

  it('grows with the tier, follows the sun, and dims in rain', () => {
    const med = leafTransmission('medium', on);
    const high = leafTransmission('high', on);
    const ultra = leafTransmission('ultra', on);
    expect(med.gain).toBeGreaterThan(0);
    expect(high.gain).toBeGreaterThan(med.gain);
    expect(ultra.gain).toBeGreaterThan(high.gain);
    expect(high.gain).toBeLessThanOrEqual(0.7);

    const wet = leafTransmission('high', { ...on, rain: 1 });
    expect(wet.gain).toBeCloseTo(high.gain * 0.55, 5);

    const lowSun = leafTransmission('high', { ...on, day: 0.09 });
    expect(lowSun.gain).toBeCloseTo(high.gain * 0.5, 4);
    expect(leafTransmission('high', { ...on, day: 0.5 }).gain).toBe(high.gain);
  });

  it('locks the high-noon number', () => {
    expect(leafTransmission('high', on)).toEqual({ gain: 0.55 });
    expect(leafTransmission('medium', on)).toEqual({ gain: 0.44 });
    expect(leafTransmission('ultra', on)).toEqual({ gain: 0.6325 });
  });

  it('uses the GFX-02 sun height, off at night and full at noon', () => {
    expect(leafSunHeight(0.5)).toBeCloseTo(1, 5);
    expect(leafSunHeight(0.25)).toBeCloseTo(0, 5);
    expect(leafSunHeight(0)).toBeCloseTo(0, 5);
  });
});

describe('GX-LEAF gates', () => {
  it('opts out only on ?leaf=0, and treats ?gpu=1 as the phone path', () => {
    expect(leafOptOut('?leaf=0')).toBe(true);
    expect(leafOptOut('?gpu=1&leaf=0')).toBe(true);
    expect(leafOptOut('?leaf=1')).toBe(false);
    expect(leafOptOut('?gpu=1')).toBe(false);
    expect(leafSoftware('?gpu=1', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', 'HeadlessChrome')).toBe(false);
    expect(leafSoftware('', 'ANGLE (SwiftShader)', '')).toBe(true);
    expect(leafSoftware('', 'Apple GPU', 'iPhone')).toBe(false);
  });

  it('patches grass and forest crowns, not the gfx=1 cover and not litter', () => {
    expect(foliageWindKey('tfwind-g-0.55-0.4')).toBe(true);
    expect(foliageWindKey('tfwind-f-7-0.55')).toBe(true);
    expect(foliageWindKey('tfwind-f-1.6-0.2')).toBe(true);
    expect(foliageWindKey('tfwind-g-0.56-0.3|cover-root-ao-dew-transmission-v4')).toBe(false);
    expect(foliageWindKey('tfwind-f-0.7-0.3')).toBe(false);
    expect(foliageWindKey('tfwind-f-0.55-0.13')).toBe(false);
    expect(foliageWindKey('')).toBe(false);
  });
});

describe('GX-LEAF wiring', () => {
  const glsl = readFileSync('client/src/render/leaf-transmission.ts', 'utf8');
  const wire = readFileSync('client/src/wire.ts', 'utf8');
  const runtime = readFileSync('client/src/render/gfx/runtime.ts', 'utf8');

  it('adds the backlight term in the existing fragment and does not add a pass or a mesh', () => {
    expect(glsl).toContain('totalEmissiveRadiance');
    expect(glsl).toContain('vec3(0.85, 1.0, 0.48)');
    expect(glsl).toContain('emissivemap_fragment');
    expect(glsl).toContain('vTfWorld');
    expect(glsl).toContain('vTfH');
    expect(glsl).not.toContain('WebGLRenderTarget');
    expect(glsl).not.toContain('EffectComposer');
    expect(glsl).not.toContain('InstancedMesh');
    expect(glsl).toContain('leaf=0');
  });

  it('is hooked from wire, not from main, so the phone-light and film-grade hooks stay clear', () => {
    expect(wire).toContain('installLeafTransmission()');
    expect(wire).toContain('syncLeafTransmission(');
    expect(wire).toContain('GROK:leaf');
    const main = readFileSync('client/src/main.ts', 'utf8');
    expect(main).not.toContain('leaf-transmission');
  });

  it('leaves the gfx=1 litter batch where it was', () => {
    expect(runtime).toContain("litter.visible=this.mesh.visible&&(q==='high'||q==='ultra')");
    expect(runtime).toContain('if(!privateCtx.enabled)return;');
    expect(runtime).toContain('gfx-ground-leaf-litter');
  });
});
