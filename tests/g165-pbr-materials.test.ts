import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { matFor, matSpec, MAT_KINDS } from '../client/src/render/gfx/materials.ts';
import { shapedToolMesh } from '../client/src/actors/tool-meshes.ts';

describe('G165 PBR materials from ChatGPT T-27 table', () => {
  it('exposes iron/leather/cloth/wood specs with Rust-like contrast', () => {
    expect(MAT_KINDS).toContain('iron');
    expect(MAT_KINDS).toContain('leather');
    expect(MAT_KINDS).toContain('cloth');
    const iron = matSpec('iron');
    const cloth = matSpec('cloth');
    expect(iron.metalness).toBeGreaterThan(0.5);
    expect(iron.roughness).toBeLessThan(cloth.roughness);
  });

  it('axe blade uses iron metalness, handle uses wood roughness', () => {
    const axe = shapedToolMesh('axe');
    expect(axe).toBeTruthy();
    const mats: { metal: number; rough: number }[] = [];
    axe!.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const std = m.material as THREE.MeshStandardMaterial;
      if (std?.metalness != null) mats.push({ metal: std.metalness, rough: std.roughness });
    });
    expect(mats.some((m) => m.metal > 0.5)).toBe(true);
    expect(mats.some((m) => m.metal < 0.1 && m.rough > 0.7)).toBe(true);
  });

  it('matFor caches by kind+color', () => {
    const a = matFor('leather', '#8a5a38');
    const b = matFor('leather', '#8a5a38');
    expect(a).toBe(b);
  });
});
