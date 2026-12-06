import { describe, it, expect } from 'vitest';
import { matSpec, MAT_KINDS } from '../client/src/render/gfx/mat-spec.ts';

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
});
