/* GX-BB: far two-triangle cards for habitat plants the triangle budget drops.
   High keeps nearest meshes until 60_000 triangles; the 8–18 m tail comes back as cards. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HABITAT_TRI_BUDGET, budgetPoints } from '../client/src/render/habitat-budget.ts';
import { habitatPatch, LIMITS } from '../client/src/render/gfx/habitat-art-data.mjs';
import { regionAt } from '../shared/world/regions.ts';
import {
  BB_CAP,
  BB_FAR,
  BB_NEAR,
  BB_TRIS,
  atlasTileUv,
  billboardAtlasOptOut,
  billboardCards,
  billboardOptOut,
  billboardSoftware,
  billboardSunGain,
  billboardsActive,
  habitatArtOn,
  replacedTris,
} from '../client/src/render/habitat-billboard-model.ts';

/** Triangles per plant measured on main (habitatPlantGeometry position.count / 3). */
const TRIS: Record<string, number> = {
  bunchgrass: 63, wildflower: 240, palmetto: 266, fern: 280, sapling: 318, deadwood: 30,
  sedge: 51, cattail: 113, reed: 153, scrub: 274, dunegrass: 63, lilypad: 30,
};
const fakeGeo = (kind: never) => ({ getAttribute: () => ({ count: TRIS[kind as string]! * 3 }), index: null, dispose: () => {} });
const flat = () => ({ y: 10, slope: 0 });
const trisOf = (ps: { kind: string }[]) => ps.reduce((s, p) => s + TRIS[p.kind]!, 0);

describe('GX-BB habitat far billboards', () => {
  it('keeps real meshes inside the budget and cards only the dropped 8–18 m tail', () => {
    const all = habitatPatch({ seed: 345, cx: 0, cz: 0, region: 'forest', quality: 'high', sample: flat }).slice(0, LIMITS.high);
    expect(all.length).toBe(LIMITS.high);
    expect(trisOf(all)).toBeGreaterThan(150_000);
    const kept = budgetPoints(all, 'high', fakeGeo);
    expect(trisOf(kept)).toBeLessThanOrEqual(HABITAT_TRI_BUDGET.high);
    const cards = billboardCards(all, kept.length);
    expect(cards.length).toBeGreaterThan(80);
    expect(cards.length).toBeLessThanOrEqual(BB_CAP);
    for (const c of cards) {
      expect(c.distance).toBeGreaterThanOrEqual(BB_NEAR);
      expect(c.distance).toBeLessThanOrEqual(BB_FAR);
    }
    const farKept = Math.max(...kept.map((p) => p.distance));
    expect(Math.min(...cards.map((c) => c.distance))).toBeGreaterThanOrEqual(farKept);
    const meshTris = cards.length * BB_TRIS;
    const full = replacedTris(cards, (k) => TRIS[k]!);
    expect(meshTris).toBe(cards.length * 2);
    expect(full).toBeGreaterThan(meshTris * 20);
    expect(meshTris).toBeLessThan(2_000);
    const tall = (kind: string) => Math.max(...cards.filter((c) => c.kind === kind).map((c) => c.height));
    expect(tall('sapling')).toBeGreaterThan(tall('bunchgrass') * 1.8);
  });

  it('does not card a plant the budget still draws, and an untrimmed patch has no cards', () => {
    const pts = [
      { kind: 'fern', x: 1, y: 0, z: 0, scale: 1, variant: 0, distance: 4 },
      { kind: 'sapling', x: 9, y: 0, z: 0, scale: 1, variant: 1, distance: 9 },
      { kind: 'bunchgrass', x: 12, y: 0, z: 0, scale: 1, variant: 2, distance: 12 },
      { kind: 'reed', x: 20, y: 0, z: 0, scale: 1, variant: 0, distance: 20 },
    ];
    expect(billboardCards(pts, 2).map((c) => c.kind)).toEqual(['bunchgrass']);
    expect(billboardCards(pts, pts.length)).toEqual([]);
    const lake = habitatPatch({ seed: 345, cx: 0, cz: 0, region: 'lake', quality: 'high', sample: flat });
    const kept = budgetPoints(lake, 'high', fakeGeo);
    expect(kept.length).toBe(lake.length);
    expect(billboardCards(lake, kept.length)).toEqual([]);
  });

  it('is medium and above only; low, saver, software, ?bb=0 and ?habitat=0 stay off', () => {
    expect(billboardsActive('high', { soft: false, saver: false, enabled: true })).toBe(true);
    expect(billboardsActive('medium', { soft: false, saver: false, enabled: true })).toBe(true);
    expect(billboardsActive('ultra', { soft: false, saver: false, enabled: true })).toBe(true);
    expect(billboardsActive('low', { soft: false, saver: false, enabled: true })).toBe(false);
    expect(billboardsActive('high', { soft: false, saver: true, enabled: true })).toBe(false);
    expect(billboardsActive('high', { soft: true, saver: false, enabled: true })).toBe(false);
    expect(billboardsActive('high', { soft: false, saver: false, enabled: false })).toBe(false);
    expect(billboardOptOut('?gpu=1&bb=0')).toBe(true);
    expect(billboardOptOut('?gpu=1')).toBe(false);
    expect(billboardAtlasOptOut('?gpu=1&bbatlas=0')).toBe(true);
    expect(billboardAtlasOptOut('?gpu=1')).toBe(false);
    const uv = atlasTileUv(2, 0, 0);
    expect(uv[0]).toBeGreaterThan(2 / 12);
    expect(uv[0]).toBeLessThan(3 / 12);
    expect(atlasTileUv(0, 1, 1)[0]).toBeLessThan(1 / 12);
    expect(habitatArtOn('?habitat=0')).toBe(false);
    expect(habitatArtOn('?gpu=1')).toBe(true);
    expect(billboardSoftware('?gpu=1', 'ANGLE (SwiftShader)', 'HeadlessChrome')).toBe(false);
    expect(billboardSoftware('', 'ANGLE (SwiftShader)', 'HeadlessChrome')).toBe(true);
    expect(billboardSoftware('?bb=0', 'Apple GPU', 'iPhone')).toBe(false);
    expect(billboardSunGain('high', 1, true)).toBeGreaterThan(0.4);
    expect(billboardSunGain('high', 0, true)).toBe(0);
    expect(billboardSunGain('low', 1, false)).toBe(0);
    expect(billboardSunGain('medium', 1, true)).toBeLessThan(billboardSunGain('high', 1, true));
  });

  it('stands in the forest the phone shot uses, and the hook is wire.ts not main.ts', () => {
    expect(regionAt(-380, -340).id).toBe('forest');
    expect(regionAt(-380, -340).inside).toBe(true);
    const wire = readFileSync('client/src/wire.ts', 'utf8');
    expect(wire).toContain("import { disposeHabitatBillboards, syncHabitatBillboards } from './render/habitat-billboard'; // ==== GROK:bb ====");
    expect(wire).toContain("guard('bb', () => syncHabitatBillboards(ctx, location.search)); // ==== GROK:bb ====");
    expect(wire).toContain('disposeHabitatBillboards(); // ==== GROK:bb ====');
    const main = readFileSync('client/src/main.ts', 'utf8');
    expect(main.includes('habitat-billboard')).toBe(false);
    const view = readFileSync('client/src/render/habitat-billboard.ts', 'utf8');
    expect(view).toContain('new THREE.InstancedMesh');
    expect(view.match(/new THREE\.InstancedMesh/g)?.length).toBe(1);
    expect(view).toContain('m.castShadow = false');
    expect(view).toContain("customProgramCacheKey = () => 'tf-hab-bb-v1'");
    expect(view).toContain("customProgramCacheKey = () => 'tf-hab-bb-atlas-v1'");
    expect(view).toContain('renderAlbedoAtlas');
    expect(view).toContain('Material.prototype.onBeforeCompile');
    const atlas = readFileSync('client/src/render/impostors.ts', 'utf8');
    expect(atlas).toContain('export function renderAlbedoAtlas');
  });
});
