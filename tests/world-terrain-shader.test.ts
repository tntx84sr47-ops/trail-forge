/**
 * WORLD W-A2 (owner "blue world"): the terrain shader patch called perturbNormal2Arb, which three.js no longer has
 * (r15x+ builds `tbn` in normal_fragment_begin). The fragment shader failed to compile, the ground vanished and only the
 * background with floating grass was left. Guard: no client shader code may call removed three.js GLSL functions, and
 * the terrain normal patch uses the tangent-space define three sets today.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|js|glsl)$/.test(f) ? [p] : [];
  });

describe('terrain shader', () => {
  it('no removed three.js GLSL helpers in client shader code', () => {
    const bad = walk('client/src').filter((f) => /perturbNormal2Arb\s*\(/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('terrain normal patch: tangent-space define and tbn, plus the plain-ground fallback', () => {
    const src = readFileSync('client/src/render/terrain.ts', 'utf8');
    expect(src).toContain('#ifdef USE_NORMALMAP_TANGENTSPACE');
    expect(src).toContain('normal = normalize( tbn * mapN );');
    expect(src).toContain('export function ensureTerrainVisible');
    expect(readFileSync('client/src/main.ts', 'utf8')).toContain('ensureTerrainVisible(renderer, terrain)');
  });
});
