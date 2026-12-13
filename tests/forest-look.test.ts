import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  barkLuma,
  crownRadius,
  dressPlan,
  forestLookWanted,
  forestOptOut,
  forestSoftware,
  instanceTint,
  kindFromUrl,
  mossUv,
  recipeFor,
  recipeTris,
  type DressTree,
} from '../client/src/render/forest-look-model.ts';
import { forestFxOptOut, forestWind, forestXmit, undergrowthPlan } from '../client/src/render/forest-fx-model.ts';

describe('GX-FOREST silhouettes', () => {
  const pine = recipeFor('pine', 4);
  const birch = recipeFor('birch', 4);
  const oak = recipeFor('oak', 4);
  const palm = recipeFor('palm', 4);

  it('pine is a narrow cone, birch a vase, oak a wide dome', () => {
    expect(pine.height).toBeGreaterThan(birch.height);
    expect(birch.height).toBeGreaterThan(oak.height);
    expect(crownRadius(pine)).toBeLessThan(crownRadius(birch));
    expect(crownRadius(birch)).toBeLessThan(crownRadius(oak));
    expect(crownRadius(oak)).toBeGreaterThan(crownRadius(pine) * 1.8);
    expect(crownRadius(pine)).toBeLessThan(2.8);
  });

  it('bark and leaves match the species', () => {
    expect(barkLuma(birch)).toBeGreaterThan(barkLuma(pine));
    expect(barkLuma(birch)).toBeGreaterThan(barkLuma(oak));
    expect(pine.cards.every((c) => c.leaf === 2)).toBe(true);
    expect(oak.cards.every((c) => c.leaf === 1)).toBe(true);
    expect(birch.cards.every((c) => c.leaf === 4)).toBe(true);
    expect(palm.cards.every((c) => c.leaf === 3)).toBe(true);
    expect(palm.cards.length).toBeGreaterThan(8);
    expect(pine.segs.length).toBeGreaterThan(6);
  });

  it('stays under the old icosahedron crown, and a sapling is the same shape smaller', () => {
    for (const k of ['pine', 'birch', 'oak', 'palm'] as const) {
      expect(recipeTris(recipeFor(k, 2))).toBeLessThan(900);
      const young = recipeFor(k, 2, 'sapling');
      const grown = recipeFor(k, 2, 'mature');
      expect(young.height).toBeLessThan(grown.height * 0.6);
      expect(recipeTris(young)).toBeLessThan(recipeTris(grown));
    }
  });

  it('maps the templates the forest actually instances', () => {
    expect(kindFromUrl('./assets/nature/PineTree_1.glb')).toBe('pine');
    expect(kindFromUrl('./assets/nature/BirchTree_1.glb')).toBe('birch');
    expect(kindFromUrl('./assets/nature/CommonTree_1.glb')).toBe('oak');
    expect(kindFromUrl('./assets/nature/PalmTree_1.glb')).toBe('palm');
    expect(kindFromUrl('alder://cottonwood')).toBe('alder');
    const alder = recipeFor('alder', 4);
    expect(alder.height).toBeGreaterThan(oak.height);
    expect(crownRadius(alder)).toBeLessThan(crownRadius(oak));
    expect(alder.cards.every((c) => c.leaf === 5)).toBe(true);
    expect(kindFromUrl('./assets/nature/Rock_1.glb')).toBeNull();
    expect(kindFromUrl('./assets/nature/Bush_1.glb')).toBeNull();
  });
});

describe('GX-FOREST tint, edge and floor', () => {
  it('ages and regions: young brighter, ancient darker, lake oak yellower, ridge pine bluer', () => {
    const young = instanceTint('oak', 'forest', 0.05);
    const old = instanceTint('oak', 'forest', 0.95);
    expect(young.g).toBeGreaterThan(old.g);
    const lake = instanceTint('oak', 'lake', 0.5);
    const wood = instanceTint('oak', 'forest', 0.5);
    expect(lake.r).toBeGreaterThan(wood.r);
    expect(lake.b).toBeLessThan(wood.b);
    const ridge = instanceTint('pine', 'ridge', 0.5);
    const pine = instanceTint('pine', 'forest', 0.5);
    expect(ridge.b).toBeGreaterThan(pine.b);
    expect(ridge.r).toBeLessThan(pine.r);
  });

  it('feathers a grove outward and drops logs inside, and leaves a lone oak alone', () => {
    const clump: DressTree[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      clump.push({ x: Math.cos(a) * 4, z: Math.sin(a) * 4, kind: 'pine', scale: 1 });
    }
    // pull them tight so each has several neighbours, then add a ring of edge trees
    const trees: DressTree[] = clump.map((t) => ({ ...t, x: t.x * 0.4, z: t.z * 0.4 }));
    trees.push({ x: 24, z: 1, kind: 'pine', scale: 1 });
    trees.push({ x: 28, z: 4, kind: 'oak', scale: 1.2 });
    const camp = { x: 0, z: -40 };
    const plan = dressPlan(trees, { camp, focus: { x: 0, z: 0 } });
    const saplings = plan.filter((p) => p.what === 'sapling');
    expect(saplings.length).toBeGreaterThan(0);
    for (const s of saplings) {
      expect(Math.hypot(s.x, s.z)).toBeGreaterThan(18);
    }
    expect(plan.some((p) => p.what === 'log' || p.what === 'stump')).toBe(true);
    const lone = dressPlan([{ x: 40, z: 40, kind: 'oak', scale: 1 }], { camp: { x: 0, z: 0 }, focus: { x: 40, z: 40 } });
    expect(lone.filter((p) => p.what === 'sapling')).toEqual([]);
    const capped = dressPlan(trees, { camp, focus: { x: 0, z: 0 }, caps: { logs: 1, stumps: 1, saplings: 1 } });
    expect(capped.filter((p) => p.what === 'log').length).toBeLessThanOrEqual(1);
    expect(capped.filter((p) => p.what === 'sapling').length).toBeLessThanOrEqual(1);
  });

  it('keeps the camp clearing empty', () => {
    const trees: DressTree[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      trees.push({ x: Math.cos(a) * 6, z: Math.sin(a) * 6, kind: 'pine', scale: 1 });
    }
    const plan = dressPlan(trees, { camp: { x: 0, z: 0 }, focus: { x: 0, z: 0 } });
    expect(plan).toEqual([]);
  });
});

describe('GX-FOREST fx', () => {
  it('rain weighs the sway and speeds the leaf shiver, and ?forestfx=0 is still', () => {
    const calm = forestWind({ strength: 0.4, gust: 0, rain: 0, enabled: true });
    const wet = forestWind({ strength: 0.4, gust: 0, rain: 1, enabled: true });
    const gale = forestWind({ strength: 1, gust: 1, rain: 0, enabled: true });
    expect(wet.bend).toBeLessThan(calm.bend);
    expect(wet.flutter).toBeGreaterThan(calm.flutter);
    expect(gale.bend).toBeGreaterThan(calm.bend);
    expect(forestWind({ strength: 1, gust: 1, rain: 1, enabled: false })).toEqual({ bend: 0, flutter: 0 });
    expect(forestXmit({ enabled: true, day: 1 })).toBeGreaterThan(forestXmit({ enabled: true, day: 0.09 }));
    expect(forestXmit({ enabled: false, day: 1 })).toBe(0);
    expect(forestFxOptOut('?forestfx=0')).toBe(true);
    expect(forestFxOptOut('?gpu=1')).toBe(false);
    const moss = mossUv();
    expect(moss[3]).toBeLessThan(0.5);
  });

  it('puts ferns, moss, litter, sticks and a bush on the floor of a grove, not in the camp', () => {
    const trees = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      trees.push({ x: Math.cos(a) * 8, z: Math.sin(a) * 8 });
    }
    const floor = undergrowthPlan(trees, { camp: { x: 200, z: 200 }, focus: { x: 0, z: 0 } });
    expect(floor.some((i) => i.what === 'fern')).toBe(true);
    expect(floor.some((i) => i.what === 'moss')).toBe(true);
    expect(floor.some((i) => i.what === 'litter')).toBe(true);
    expect(floor.some((i) => i.what === 'stick')).toBe(true);
    expect(floor.some((i) => i.what === 'bush')).toBe(true);
    const home = undergrowthPlan(trees, { camp: { x: 0, z: 0 }, focus: { x: 0, z: 0 } });
    expect(home).toEqual([]);
  });
});

describe('GX-FOREST gates', () => {
  const on = { saver: false, soft: false, enabled: true };

  it('is Medium and above only', () => {
    expect(forestLookWanted('low', on)).toBe(false);
    expect(forestLookWanted('medium', on)).toBe(true);
    expect(forestLookWanted('high', on)).toBe(true);
    expect(forestLookWanted('ultra', on)).toBe(true);
    expect(forestLookWanted('high', { ...on, saver: true })).toBe(false);
    expect(forestLookWanted('high', { ...on, soft: true })).toBe(false);
    expect(forestLookWanted('ultra', { ...on, enabled: false })).toBe(false);
  });

  it('?forest=0 is the off switch, and ?gpu=1 is the phone path', () => {
    expect(forestOptOut('?forest=0')).toBe(true);
    expect(forestOptOut('?gpu=1&forest=0')).toBe(true);
    expect(forestOptOut('?gpu=1')).toBe(false);
    expect(forestSoftware('?gpu=1', 'ANGLE (SwiftShader)', 'HeadlessChrome')).toBe(false);
    expect(forestSoftware('', 'ANGLE (SwiftShader)', '')).toBe(true);
    expect(forestSoftware('', 'Apple GPU', 'iPhone')).toBe(false);
  });
});

describe('GX-FOREST wiring', () => {
  const look = readFileSync('client/src/render/forest-look.ts', 'utf8');
  const model = readFileSync('client/src/render/forest-look-model.ts', 'utf8');
  const wire = readFileSync('client/src/wire.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const live = readFileSync('client/src/render/gfx-trees-live.ts', 'utf8');
  const glb = readFileSync('client/src/render/glb-forest.ts', 'utf8');

  it('rides the existing wind material and does not add a second sun-through-leaf term', () => {
    expect(look).toContain('applyWind(mat, { height: 7, amp: 0.62 })');
    expect(look).toContain('tfwind-f-7-');
    expect(look).toContain('alphaTest');
    expect(look).not.toContain('tfLeafGain');
    expect(look).toContain('totalEmissiveRadiance');
    expect(look).toContain('tfForestFx');
    expect(look).toContain('tfLeafAng');
    expect(look).not.toContain('position.x * 17');
    expect(look).not.toContain('WebGLRenderTarget');
    expect(model).not.toContain('from \'three\'');
    expect(model).not.toContain('tfLeafGain');
  });

  it('is hooked from wire, not main', () => {
    expect(wire).toContain('syncForestLook(');
    expect(wire).toContain('GROK:forest');
    expect(main).not.toContain('forest-look');
    expect(live).toContain('whenForestAtlas');
    expect(readFileSync('client/src/physics/logs-render.ts', 'utf8')).toContain('forestFelledLog');
    expect(live).toContain('forestLookActive');
    expect(glb).toContain('forestLook');
  });
});
