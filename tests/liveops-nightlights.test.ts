import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { NL, darkK, fireLight, firesOf, nearest, nightlightsOff } from '../client/src/render/nightlights-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-NIGHTLIGHTS', () => {
  it('N1 the lights count only in the dark; off with ?nightlights=0', () => {
    expect(darkK(0)).toBe(1);
    expect(darkK(1)).toBe(0);
    expect(darkK(0.4)).toBeGreaterThan(0);
    expect(darkK(0.4)).toBeLessThan(1);
    expect(nightlightsOff('?nightlights=0')).toBe(true);
    expect(nightlightsOff('?nightlights=1&x=0')).toBe(false);
  });

  it('N2 the fires are the game\'s own: camp, campfires, furnaces, the lit story lantern', () => {
    const st = {
      camp: { x: 1, z: 2 },
      builds: [{ id: 'campfire', x: 5, z: 5 }, { id: 'furnace', x: 9, z: 9 }, { id: 'wall', x: 0, z: 0 }],
      story: { lanternLit: true, sites: { lantern: { x: 20, z: 20 } } },
    };
    expect(firesOf(st).map((f) => f.kind)).toEqual(['campfire', 'campfire', 'furnace', 'lantern']);
    expect(firesOf({ ...st, story: { lanternLit: false, sites: { lantern: { x: 1, z: 1 } } } })).toHaveLength(3);
    expect(firesOf({})).toEqual([]);
    // the same sources the Murk fears
    const mobs = readFileSync(new URL('../shared/combat/mobs.ts', import.meta.url), 'utf8');
    for (const k of ["'campfire'", "'furnace'", 'lanternLit']) expect(mobs).toContain(k);
  });

  it('N3 a fire becomes an omni light over its ground', () => {
    const l = fireLight({ x: 3, z: 4, kind: 'campfire' }, 10);
    expect(l).toMatchObject({ x: 3, z: 4, nx: 0, nz: 0, g: 10 });
    expect(l.y).toBeCloseTo(10 + NL.campfire.h, 9);
    expect(fireLight({ x: 0, z: 0, kind: 'furnace' }, 0).y).toBeGreaterThan(l.y - 10);
    for (const k of ['campfire', 'furnace', 'lantern'] as const) expect(NL[k].k).toBeLessThanOrEqual(1);
  });

  it('N4 only the nearest lights within reach, capped', () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ x: i, z: 0 }));
    const n = nearest(many, 0, 0);
    expect(n.length).toBeLessThanOrEqual(NL.maxLights);
    expect(n[0]!.x).toBe(0);
    expect(n.every((l) => l.x <= NL.nearM)).toBe(true);
    expect(nearest([{ x: 999, z: 0 }], 0, 0)).toEqual([]);
  });

  it('N5 no new draws: windows and omni lights share GFX-WETGLINT and GFX-LITRAIN; hooked once in main.ts', () => {
    const nl = read('render/nightlights.ts');
    expect(nl).not.toMatch(/new THREE\.(Mesh|InstancedMesh|Points|PointLight)/);
    expect(nl).toContain("'tool:lantern'");
    for (const f of ['render/wetglint.ts', 'render/litrain.ts']) {
      const s = read(f);
      expect(s).toContain('attribute float aK');
      expect(s).toMatch(/uKl/);
      expect(s).toMatch(/lights\?: NightLights/);
    }
    const main = read('main.ts');
    expect(main.split('\n').filter((l) => /GFX-NIGHTLIGHTS\b/.test(l))).toHaveLength(3);
    expect(main.indexOf('nightLights.update(')).toBeLessThan(main.indexOf('wetGlint.update('));
    expect(main).toMatch(/litRain\.update\(game\.state, scene, windowSpill, nightLights\)/);
  });
});
