/**
 * H16: ridden horse must stay opaque under fadeNearBodies for seat/rein reads.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('H16 ridden opaque fade', () => {
  it('forces opacity 1 for fauna.riddenMesh() in fadeNearBodies', () => {
    const main = readFileSync('client/src/main.ts', 'utf8');
    expect(main).toMatch(/function fadeNearBodies/);
    expect(main).toMatch(/fauna\.riddenMesh\(\)/);
    expect(main).toMatch(/if \(ride && g === ride\)/);
    expect(main).toMatch(/setBodyOpacity\(g, 1\)/);
  });
});
