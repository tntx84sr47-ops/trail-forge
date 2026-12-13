import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAST_BUDGET } from '../client/src/actors/cast-look-model.ts';

/** Triangles and material names out of a GLB, with no three.js import. */
function glbStats(file: string): { tris: number; materials: string[] } {
  const data = readFileSync(resolve(file));
  const magic = data.toString('utf8', 0, 4);
  expect(magic).toBe('glTF');
  const jlen = data.readUInt32LE(12);
  const doc = JSON.parse(data.toString('utf8', 20, 20 + jlen)) as {
    materials?: { name?: string }[];
    meshes?: { primitives: { indices?: number; attributes?: { POSITION?: number } }[] }[];
    accessors?: { count: number }[];
  };
  let tris = 0;
  for (const mesh of doc.meshes ?? []) {
    for (const prim of mesh.primitives) {
      const acc = prim.indices != null ? doc.accessors?.[prim.indices] : doc.accessors?.[prim.attributes?.POSITION ?? -1];
      tris += Math.round((acc?.count ?? 0) / 3);
    }
  }
  return { tris, materials: (doc.materials ?? []).map((m) => m.name ?? '') };
}

const files: [string, number, string[]][] = [
  ['client/public/assets/cast/hero-near.glb', CAST_BUDGET.heroNearTris, ['H_Skin', 'H_Shirt', 'H_Vest', 'H_Trousers', 'H_Boots', 'H_Hat', 'H_Eye', 'H_Teeth']],
  ['client/public/assets/cast/hero-mid.glb', CAST_BUDGET.heroMidTris, ['H_Skin', 'H_Shirt']],
  ['client/public/assets/cast/hero-far.glb', CAST_BUDGET.heroFarTris, ['H_Skin']],
  ['client/public/assets/cast/adam-near.glb', CAST_BUDGET.adamNearTris, ['H_Skin', 'H_Shirt', 'H_Vest', 'H_Eye', 'H_Teeth']],
  ['client/public/assets/cast/adam-mid.glb', CAST_BUDGET.adamMidTris, ['H_Skin']],
  ['client/public/assets/cast/adam-far.glb', CAST_BUDGET.adamFarTris, ['H_Skin']],
];

describe('cast look glbs', () => {
  it.each(files)('%s stays inside its triangle cap and keeps a readable material set', (file, cap, need) => {
    const stats = glbStats(file);
    expect(stats.tris).toBeGreaterThan(800);
    expect(stats.tris).toBeLessThanOrEqual(cap);
    for (const name of need) expect(stats.materials.some((m) => m.startsWith(name))).toBe(true);
  });
});
