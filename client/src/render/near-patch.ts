/**
 * W17: the v1 near patch mesh (layout and heights: near-patch-grid.ts). A child of the coarse terrain mesh, drawn with
 * the same material (same splat, paths and wet shader); the material discards coarse fragments inside `hole`. The patch
 * re-centres from the terrain's onBeforeRender when the camera has moved a quarter of its side (one rebuild, ~4k height
 * reads). `terrain.userData.groundAt(x, z)` gives the drawn height there (mesh-ground.ts `groundFix` reads it).
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { patchDrawn, patchHeights, patchLayout, patchStale, type CoarseGrid, type PatchLayout } from './near-patch-grid';

export const nearPatchStats = { builds: 0, verts: 0, side: 0, cell: 0 };

export function attachNearPatch(
  terrain: THREE.Mesh,
  game: Game,
  size: number,
  seg: number,
  mat: THREE.Material,
  hole: THREE.Vector4,
  paint: (x: number, z: number, y: number, n: number, out: Float32Array, i: number, tintOut?: Float32Array) => void,
): THREE.Mesh {
  const g: CoarseGrid = { size, seg };
  const first = patchLayout(g, game.state.player.position.x, game.state.player.position.z);
  const geo = new THREE.PlaneGeometry(first.side, first.side, first.n, first.n);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const splat = new Float32Array(count * 3);
  const tint = new Float32Array(count * 3).fill(1);
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 3));
  geo.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  geo.setAttribute('tfPatch', new THREE.BufferAttribute(new Float32Array(count).fill(1), 1));
  const patch = new THREE.Mesh(geo, mat);
  patch.name = 'terrain-near';
  patch.receiveShadow = true;
  let lay: PatchLayout | null = null;
  let hs = new Float32Array(count);
  const build = (x: number, z: number) => {
    const p = patchLayout(g, x, z);
    if (p.n + 1 !== Math.round(Math.sqrt(count))) return; // layout is fixed per mesh (same seg)
    hs = patchHeights(g, p, game.heightAt, hs);
    const r = p.n + 1;
    for (let j = 0; j <= p.n; j++)
      for (let i = 0; i <= p.n; i++) {
        const k = j * r + i;
        const wx = p.x0 + i * p.cell;
        const wz = p.z0 + j * p.cell;
        pos.setXYZ(k, wx, hs[k]!, wz);
        paint(wx, wz, hs[k]!, game.heightAt(wx + 1.5, wz) - game.heightAt(wx - 1.5, wz), splat, k, tint); // W120: the meadow tint too
      }
    pos.needsUpdate = true;
    (geo.attributes.splat as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.tint as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    hole.set(p.x0, p.z0, p.x0 + p.side, p.z0 + p.side);
    lay = p;
    nearPatchStats.builds++;
    nearPatchStats.verts = count;
    nearPatchStats.side = p.side;
    nearPatchStats.cell = p.cell;
  };
  build(first.x0 + first.side / 2, first.z0 + first.side / 2);
  terrain.add(patch);
  const prev = terrain.onBeforeRender;
  terrain.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    prev.call(this, renderer, scene, camera, geometry, material, group);
    const c = camera.position;
    if (patchStale(g, lay, c.x, c.z)) build(c.x, c.z);
  };
  terrain.userData.groundAt = (x: number, z: number): number | null => (lay ? patchDrawn(lay, hs, x, z) : null);
  terrain.userData.nearPatch = { mesh: patch, hole, layout: () => lay }; // QA / e2e: before/after shots
  return patch;
}
