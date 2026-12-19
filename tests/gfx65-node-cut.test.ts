import { describe, expect, it } from 'vitest';
import {
  CHOP_Y, CutSides, FACETS_FULL, STEPS, WORKER_R, cutStep, nodeCutOn, notchHeight, notchShape, rockFacets,
} from '../client/src/world/node-cut-model.ts';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../client/src/${f}`, import.meta.url), 'utf8');
const tree = (hp: number) => ({ id: 'tree-7', kind: 'tree', x: 10, z: 20, hp, maxHp: 12 });

describe('GFX-65 the cut shows on the node', () => {
  it('a node is dressed only while worked: untouched, whole again or felled shows nothing; steps are coarse', () => {
    expect(cutStep(tree(12))).toBe(0);
    expect(cutStep(tree(0))).toBe(0);
    expect(cutStep(tree(11))).toBe(1);
    expect(cutStep(tree(6))).toBe(STEPS / 2);
    expect(cutStep(tree(1))).toBe(7);
    expect(cutStep({ hp: 5, maxHp: 0 })).toBe(0);
  });

  it('the notch faces the hero who works it; another member\'s work gets a stable seeded side; respawn forgets it', () => {
    const s = new CutSides();
    s.step([tree(12)], { x: 11.3, z: 20 });
    s.step([tree(11)], { x: 11.3, z: 20 }); // lost hp with the hero 1.3 m on +x
    expect(s.side.get('tree-7')).toBeCloseTo(Math.PI / 2, 5);
    s.step([tree(10)], { x: 10, z: 21.3 }); // the first side is kept
    expect(s.side.get('tree-7')).toBeCloseTo(Math.PI / 2, 5);
    s.step([tree(12)], { x: 10, z: 21.3 }); // respawned
    expect(s.side.has('tree-7')).toBe(false);
    const far = new CutSides();
    far.step([tree(12)], { x: 10 + WORKER_R + 1, z: 20 });
    far.step([tree(9)], { x: 10 + WORKER_R + 1, z: 20 });
    expect(far.side.has('tree-7')).toBe(false);
    expect(far.of(tree(9))).toBe(far.of(tree(9)));
    expect(far.of(tree(9))).toBeGreaterThanOrEqual(0);
    far.step([], { x: 0, z: 0 });
    expect(far.side.size).toBe(0);
  });

  it('the notch widens with the work and keeps to the trunk; it is cut low, as a felling notch is', () => {
    const a = notchShape(0.1), b = notchShape(0.9);
    expect(b.arc).toBeGreaterThan(a.arc);
    expect(b.h).toBeGreaterThan(a.h);
    expect(notchHeight(b.h, 0.06, 0.9)).toBeLessThan(0.25); // a thin birch: no tall blaze
    expect(notchHeight(b.h, 0.3, 0.9)).toBe(b.h);
    expect(notchHeight(b.h, 0.01, 0)).toBe(0.08);
    expect(CHOP_Y).toBeLessThan(0.7);
  });

  it('rock facets grow in number with the work, never move, keep to the worked side', () => {
    const few = rockFacets('stone-3', 0.3, 1);
    const all = rockFacets('stone-3', 1, 1);
    expect(all).toHaveLength(FACETS_FULL);
    expect(few.length).toBeLessThan(all.length);
    expect(few).toEqual(all.slice(0, few.length));
    for (const f of all) {
      expect(Math.abs(f.a - 1)).toBeLessThanOrEqual(0.9);
      expect(f.y).toBeGreaterThanOrEqual(0.25);
      expect(f.y).toBeLessThanOrEqual(0.85);
    }
    expect(rockFacets('stone-3', 0, 1)).toEqual([]);
  });

  it('switch, and wired: ResourceView shares its node views, WorkTrace drives it, ≤ 2 instanced draws', () => {
    expect(nodeCutOn('?nodecut=0')).toBe(false);
    expect(nodeCutOn('')).toBe(true);
    const res = src('world/resources.ts');
    expect(res).toContain('nodeViews.set(n.id, m); // ==== ITEMS ==== GFX-65');
    expect(res).toContain('nodeViews.delete(id); // ==== ITEMS ==== GFX-65');
    const wt = src('world/work-trace.ts');
    expect(wt).toContain('this.cut.frame()');
    expect(wt).toContain('this.cut.sync(nodes, player)');
    const nc = src('world/node-cut.ts');
    expect(nc.match(/new THREE\.InstancedMesh\(/g)).toHaveLength(1); // one make() for both meshes
    expect(nc).toContain("'node-cut:notch'");
    expect(nc).toContain("'node-cut:facet'");
  });
});
