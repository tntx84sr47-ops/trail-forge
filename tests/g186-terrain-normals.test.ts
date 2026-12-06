import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { layerNormalsEnabled, wantExtraTerrainNormals } from '../client/src/render/terrain-normals.ts';
import { profileFor } from '../client/src/render/quality.ts';

describe('G186 optional terrain layer normals', () => {
  it('enables layer normals only when groundDetail is high/ultra (2)', () => {
    expect(layerNormalsEnabled(0)).toBe(false);
    expect(layerNormalsEnabled(1)).toBe(false);
    expect(layerNormalsEnabled(2)).toBe(true);
    expect(profileFor('low', { software: false, saver: false }).groundDetail).toBe(0);
    expect(profileFor('medium', { software: false, saver: false }).groundDetail).toBe(1);
    expect(profileFor('high', { software: false, saver: false }).groundDetail).toBe(2);
    expect(profileFor('ultra', { software: false, saver: false }).groundDetail).toBe(2);
  });

  it('loads rock/sand normal maps only on high/ultra', () => {
    expect(wantExtraTerrainNormals('low')).toBe(false);
    expect(wantExtraTerrainNormals('medium')).toBe(false);
    expect(wantExtraTerrainNormals('high')).toBe(true);
    expect(wantExtraTerrainNormals('ultra')).toBe(true);
  });

  it('ships dirt/rock/sand normal assets', () => {
    const root = resolve(__dirname, '../client/public/assets/ground');
    for (const f of ['dirt_nor.jpg', 'rock_nor.jpg', 'sand_nor.jpg', 'grass_meadow_nor.jpg']) {
      expect(existsSync(resolve(root, f)), f).toBe(true);
    }
  });
});
