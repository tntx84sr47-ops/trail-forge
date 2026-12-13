/* LIVEOPS GFX-SHADOW-KEEP: on the iPhone path the DrawGovernor switched every shadow off ~8 s into the camp on High;
   shadow-keep trims the cheap casters first and, when the device draws the frame fast, holds the shadows on.
   client/src/render/shadow-keep.ts is pure (no three import), hooked in main.ts before drawGov.update. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { shadowCategory, keepsShadow, ShadowKeepLevel, applyShadowKeep, SHADOW_CAP, FAST_MS } from '../client/src/render/shadow-keep';

describe('shadow caster categories', () => {
  it('names on the parent chain decide', () => {
    expect(shadowCategory(['rig-batch', 'char-hero-adult'], null)).toBe('family');
    expect(shadowCategory(['art-hero-hand', 'Group', 'hero-body', 'char-hero-adult'], null)).toBe('family');
    expect(shadowCategory(['resource-nodes:tree', 'resource-nodes'], null)).toBe('node');
    expect(shadowCategory(['glb-rocks', 'undergrowth'], null)).toBe('rock');
    expect(shadowCategory(['', 'undergrowth'], null)).toBe('cover');
    expect(shadowCategory(['tent-wall-l', 'camp-tent'], null)).toBe('tent');
    expect(shadowCategory(['trees'], null)).toBe('tree');
    expect(shadowCategory(['npc-costume-base'], null)).toBe('npc');
    expect(shadowCategory(['rig-batch'], 'npc')).toBe('npc');
    expect(shadowCategory(['rig-batch'], 'animal')).toBe('animal');
    expect(shadowCategory(['glb-building', 'build-holder'], null)).toBe('build');
    expect(shadowCategory(['campfire', 'camp-props'], null)).toBe('prop');
  });
  it('the family, trees and the tent always keep their shadow; cheap casters go first', () => {
    for (const l of [0, 1, 2, 3]) for (const c of ['family', 'tree', 'tent'] as const) expect(keepsShadow(c, 500, l)).toBe(true);
    for (const c of ['node', 'rock', 'cover', 'prop'] as const) { expect(keepsShadow(c, 1, 0)).toBe(true); expect(keepsShadow(c, 1, 1)).toBe(false); }
    expect([keepsShadow('npc', 20, 1), keepsShadow('npc', 20, 2), keepsShadow('npc', 10, 2), keepsShadow('npc', 5, 3)]).toEqual([true, false, true, false]);
    expect([keepsShadow('build', 60, 1), keepsShadow('build', 39, 2), keepsShadow('build', 41, 2), keepsShadow('build', 24, 3), keepsShadow('build', 26, 3)]).toEqual([true, true, false, true, false]);
  });
});

describe('level controller', () => {
  it('climbs one level per 150 ms over the cap — all three before the governor’s 600 ms', () => {
    const c = new ShadowKeepLevel();
    let t = 0;
    const steps: number[] = [];
    for (; t <= 600; t += 16) if (c.update(t, 190, true)) steps.push(t);
    expect(c.level).toBe(3);
    expect(steps.length).toBe(3);
    expect(steps[2]!).toBeLessThan(600);
  });
  it('gives a level back only when the calls it saved fit under the cap (no flicker)', () => {
    const c = new ShadowKeepLevel(150, 1000);
    c.update(0, 190, true); c.update(160, 190, true); // level 1 at 160 ms
    expect(c.level).toBe(1);
    c.update(220, 160, true); // measured: level 1 saved 30 calls
    for (let t = 240; t < 3000; t += 16) c.update(t, 120, true); // 120 + 30 = 150 ≥ cap − 8: stays
    expect(c.level).toBe(1);
    for (let t = 3000; t < 4200; t += 16) c.update(t, 100, true); // 100 + 30 < 138 for 1 s: back to 0
    expect(c.level).toBe(0);
  });
  it('holds the shadows past the cap only at the top level, after ≥ 1 s of fast frames', () => {
    const fast = new ShadowKeepLevel();
    for (let t = 0; t < 1500; t += 16) { fast.frameTime(16); fast.update(t, 180, true); }
    expect(fast.level).toBe(3);
    expect(fast.holds(171, true)).toBe(true);
    expect(fast.holds(SHADOW_CAP, true)).toBe(false); // at or under the cap nothing to hold
    expect(fast.holds(171, false)).toBe(false);
    const slow = new ShadowKeepLevel();
    for (let t = 0; t < 1500; t += 40) { slow.frameTime(40); slow.update(t, 180, true); }
    expect(slow.frameMs).toBeGreaterThan(FAST_MS);
    expect(slow.holds(171, true)).toBe(false); // a slow device: the governor decides as before
    const young = new ShadowKeepLevel();
    for (let t = 0; t < 500; t += 16) { young.frameTime(16); young.update(t, 180, true); }
    expect(young.holds(171, true)).toBe(false); // < 1 s observed
  });
});

type O = { name: string; parent: O | null; castShadow: boolean; userData: Record<string, unknown>; isMesh?: boolean; children: O[]; matrixWorld?: { elements: number[] }; traverse(cb: (o: O) => void): void };
function node(name: string, parent: O | null, mesh = false, cast = false, pos?: [number, number, number]): O {
  const e = new Array(16).fill(0); if (pos) { e[12] = pos[0]; e[13] = pos[1]; e[14] = pos[2]; }
  const o: O = { name, parent, castShadow: cast, userData: {}, isMesh: mesh, children: [], matrixWorld: { elements: e }, traverse(cb) { cb(o); for (const c of o.children) c.traverse(cb); } };
  parent?.children.push(o);
  return o;
}

describe('applyShadowKeep on a scene graph', () => {
  it('trims per level, restores the original casters at level 0, never turns a non-caster on', () => {
    const scene = node('', null);
    const hero = node('m', node('char-hero-adult', scene), true, true);
    const rock = node('glb-rocks', node('undergrowth', scene), true, true);
    const farNpc = node('', node('npc-x', scene), true, true, [40, 0, 0]);
    const grass = node('', node('grass', scene), true, false);
    expect(applyShadowKeep(scene, { x: 0, y: 0, z: 0 }, 1)).toBe(2);
    expect([hero.castShadow, rock.castShadow, farNpc.castShadow, grass.castShadow]).toEqual([true, false, false, false]);
    expect(applyShadowKeep(scene, { x: 0, y: 0, z: 0 }, 0)).toBe(0);
    expect([hero.castShadow, rock.castShadow, farNpc.castShadow, grass.castShadow]).toEqual([true, true, true, false]);
  });
});

describe('main.ts wiring', () => {
  it('feeds the governor through shadow-keep, right before drawGov.update', () => {
    const src = readFileSync('client/src/main.ts', 'utf8');
    const k = src.indexOf('const keptCalls = shadowKeep.frame(now, rawMs, renderer.info.render.calls, renderer.shadowMap.enabled, scene as never, camRig.camera.position); // ==== LIVEOPS ====');
    expect(k).toBeGreaterThan(0);
    expect(src.indexOf('const g = drawGov.update(now, keptCalls, {')).toBeGreaterThan(k);
    expect(src).toContain("import { createShadowKeep } from './render/shadow-keep'; // ==== LIVEOPS ====");
  });
});
