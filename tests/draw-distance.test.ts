import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('world draw distance (anti pop-in)', () => {
  it('resources/fauna/builds keep mid-range meshes', () => {
    const resources = readFileSync(resolve('client/src/world/resources.ts'), 'utf8');
    expect(resources).toMatch(/x\.d < 95/);
    expect(resources).toMatch(/slice\(0,\s*28\)/);

    const fauna = readFileSync(resolve('client/src/actors/fauna.ts'), 'utf8');
    expect(fauna).toMatch(/fly \? 110 : 85/);
    expect(fauna).toMatch(/slice\(0,\s*12\)/);

    const builds = readFileSync(resolve('client/src/world/builds.ts'), 'utf8');
    expect(builds).toMatch(/x\.d < 120/);
  });
});
