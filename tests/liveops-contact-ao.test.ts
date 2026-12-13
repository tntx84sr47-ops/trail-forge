import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  AO_CAP,
  AO_FADE_FAR,
  AO_MAX,
  AO_SOURCES,
  AO_STRENGTH,
  SUN_FADE_FROM,
  SUN_MAX,
  aoFalloff,
  aoRadius,
  contactAoOff,
  pickNearest,
  sunShadowK,
  sunShadowSpot,
} from '../client/src/render/contact-ao-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-CONTACT-AO', () => {
  it('feeds on the grounded instanced meshes seen on main (trees once each, rocks, resource nodes)', () => {
    const names = ['tree-colliders', 'glb-rocks', 'resource-nodes:tree', 'resource-nodes:stone', 'grass', 'habitat:bunchgrass', 'tree-impostors'];
    const fed = names.filter((n) => AO_SOURCES.some((s) => s.match.test(n)));
    expect(fed).toEqual(['tree-colliders', 'glb-rocks', 'resource-nodes:tree', 'resource-nodes:stone']); // impostors are the same trees: no double shade
    for (const k of Object.values(AO_STRENGTH)) expect(k).toBeGreaterThan(0.3), expect(k).toBeLessThan(0.8);
  });

  it('radius follows the object and stays sane', () => {
    expect(aoRadius('tree', 1, 0.6)).toBeCloseTo(2.1);
    expect(aoRadius('tree', 5, 0.6)).toBe(4);
    expect(aoRadius('tree', 0.1, 0.6)).toBe(1.2);
    expect(aoRadius('rock', 1, 2.4)).toBeCloseTo(1.488);
    expect(aoRadius('rock', Number.NaN, Number.NaN)).toBeGreaterThan(0.4);
  });

  it('picks the nearest within range, nearest first, merges stacked sources and respects the cap', () => {
    const spots = [
      { x: 50, z: 0, r: 1, k: 0.5, d2: 0 },
      { x: 5, z: 0, r: 1, k: 0.5, d2: 0 },
      { x: 5.3, z: 0.2, r: 1, k: 0.5, d2: 0 }, // stacked on the previous one
      { x: 200, z: 0, r: 1, k: 0.5, d2: 0 }, // out of range
      { x: 20, z: 0, r: 1, k: 0.5, d2: 0 },
    ];
    const kept = pickNearest(spots, 0, 0, 10, AO_FADE_FAR + 5);
    expect(kept.map((s) => s.x)).toEqual([5, 20, 50]);
    expect(pickNearest(spots, 0, 0, 2, 999).map((s) => s.x)).toEqual([5, 20]);
  });

  it('shade is darkest under the object and has no rim', () => {
    expect(aoFalloff(0)).toBe(1);
    expect(aoFalloff(1)).toBe(0);
    expect(aoFalloff(0.95)).toBeLessThan(0.01);
    for (let t = 0; t < 1; t += 0.05) expect(aoFalloff(t + 0.05)).toBeLessThanOrEqual(aoFalloff(t));
  });

  it('far sun shadow falls away from the sun, longer when the sun is low, none at night', () => {
    const high = sunShadowSpot(0, 0, 2, 3, { x: 0.2, y: 0.95, z: 0 })!;
    const low = sunShadowSpot(0, 0, 2, 3, { x: 0.8, y: 0.3, z: 0 })!;
    expect(high.x).toBeLessThan(0); // sun in +x → shadow toward −x
    expect(Math.abs(low.x)).toBeGreaterThan(Math.abs(high.x));
    expect(low.along).toBeGreaterThan(low.across);
    expect(Math.abs(low.x)).toBeLessThanOrEqual(6); // capped
    expect(sunShadowSpot(0, 0, 2, 3, { x: 0.9, y: -0.1, z: 0 })).toBeNull();
    expect(sunShadowK(0.8, 2.55)).toBeCloseTo(0.5);
    expect(sunShadowK(0.8, 0.7)).toBeLessThan(0.1); // moonlight: barely
    expect(sunShadowK(0.02, 2.55)).toBe(0);
    expect(SUN_FADE_FROM).toBeLessThan(28); // hands over inside the ±28 m shadow camera, no gap
    expect(AO_MAX.high + SUN_MAX).toBeLessThanOrEqual(AO_CAP);
  });

  it('?contactao=0 switches it off', () => {
    expect(contactAoOff('?contactao=0')).toBe(true);
    expect(contactAoOff('?gpu=1&contactao=0')).toBe(true);
    expect(contactAoOff('?contactao=00')).toBe(false);
  });

  it('one multiply-blended instanced draw, never casts, survives errors; main.ts wires it with marked lines only', () => {
    const fx = read('render/contact-ao.ts');
    expect(fx).toContain('new THREE.InstancedMesh(geo, mat, cap)');
    expect(fx).toContain('blendSrc: THREE.DstColorFactor');
    expect(fx).toContain('blendDst: THREE.ZeroFactor');
    expect(fx).toContain('mesh.castShadow = false');
    expect(fx).toContain('broken = true');
    const main = read('main.ts');
    const hooks = main.split('\n').filter((l) => /contactAO|createContactAO/.test(l));
    expect(hooks).toHaveLength(3);
    for (const l of hooks) expect(l).toContain('// ==== LIVEOPS ==== GFX-CONTACT-AO');
  });
});
