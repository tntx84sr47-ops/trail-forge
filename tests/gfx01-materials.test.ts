import { describe, it, expect } from 'vitest';
import { MAT_KINDS, matSpec } from '../client/src/render/gfx/mat-spec.ts';

describe('GFX-01 material contract', () => {
  it('keeps all dry and wet PBR scalar values in range', () => {
    expect(MAT_KINDS.length).toBeGreaterThan(0);
    for (const kind of MAT_KINDS) {
      const dry = matSpec(kind);
      const wet = matSpec(kind, true);
      for (const spec of [dry, wet]) {
        expect(spec.roughness).toBeGreaterThanOrEqual(0);
        expect(spec.roughness).toBeLessThanOrEqual(1);
        expect(spec.metalness).toBeGreaterThanOrEqual(0);
        expect(spec.metalness).toBeLessThanOrEqual(1);
      }
      expect(wet.metalness).toBe(dry.metalness);
      expect(wet.roughness).toBeLessThanOrEqual(dry.roughness);
    }
  });
  it('uses explicit wet mud roughness without changing metalness', () => {
    expect(matSpec('mud', true)).toEqual({ roughness: .42, metalness: 0 });
    expect(matSpec('mud').roughness).toBe(.84);
  });
  it('preserves materials without an explicit wet preset', () => {
    expect(matSpec('iron', true)).toEqual(matSpec('iron'));
    expect(matSpec('cloth', true)).toEqual(matSpec('cloth'));
  });
});
