import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BUILT_FIRE, FLAME_CARDS } from '../client/src/render/campfire-fx-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const buildables = JSON.parse(readFileSync(new URL('../data/buildables.json', import.meta.url), 'utf8')) as { id: string; size: number[] }[];

describe('LIVEOPS GFX-BUILT-FIRE', () => {
  it('the built campfire fire stands on the crossed logs, inside the stone ring, at a cooking-fire size', () => {
    const [w, h] = buildables.find((b) => b.id === 'campfire')!.size as [number, number, number];
    const ground = -h / 2;
    expect(BUILT_FIRE.y).toBeGreaterThan(ground); // above the ground
    expect(BUILT_FIRE.y).toBeLessThan(h * 0.1 + (h * 0.19) / 2); // not above the top of the crossed logs (builds.ts)
    const flameH = Math.max(...FLAME_CARDS.map((c) => c[2])) * BUILT_FIRE.scale;
    const flameW = Math.max(...FLAME_CARDS.map((c) => Math.abs(c[0]) + c[1] / 2)) * BUILT_FIRE.scale;
    expect(flameH).toBeGreaterThan(0.6);
    expect(flameH).toBeLessThan(1.1);
    expect(flameW).toBeLessThan(w * 0.36 + 0.1); // inside the stone ring (stones at 0.36 w)
    expect(BUILT_FIRE.keepOut).toBeGreaterThanOrEqual(w / 2);
  });

  it('world/builds.ts calls attachBuiltFire from playerMesh with marked LIVEOPS hooks only', () => {
    const src = read('world/builds.ts');
    const hooks = src.split('\n').filter((l) => l.includes('attachBuiltFire'));
    expect(hooks).toHaveLength(2); // import + call
    for (const l of hooks) expect(l).toContain('// ==== LIVEOPS ==== GFX-BUILT-FIRE');
    const fn = src.slice(src.indexOf('function playerMesh('), src.indexOf('function nativeScaffold('));
    expect(fn).toContain('attachBuiltFire(m,b,partial);return m;');
  });

  it('only finished campfires burn, ?firefx=0 keeps them cold, effects never cast and own their disposable geometry', () => {
    const fx = read('render/campfire-fx.ts');
    const attach = fx.slice(fx.indexOf('export function attachBuiltFire'));
    expect(attach).toContain("if (b.id !== 'campfire' || partial) return;");
    expect(attach).toContain('fireFxOff(location.search)');
    expect(fx).toContain("Object.defineProperty(o, 'castShadow', { get: () => false, set: () => {}");
    expect(fx).toContain('new THREE.Mesh(flameGeo.clone(), flameMat!)'); // builds.ts disposes mesh geometry on drop
    expect(fx).toContain('uPx*uScale*'); // embers and smoke shrink with the fire
  });
});
