/**
 * WORLD W134 V1-WOOD-TRAILS — the GPU side: the family woods' trails (v1-woodland.ts v1WoodTrails) as one thin ribbon
 * of trodden earth laid on the ground (a few cm up, polygon offset, soft edges from a generated texture: no asset).
 * Not in the ground's path texture (v1-paths-field): that field is sized by the paths' bounds, and trails 500–700 m
 * out would grow it by ~2 MB. One draw call, built with the forest (glb-forest), none with ?woodtrails=0 or no named
 * wood. QA: window.__tfWoodTrails { trails, metres, verts }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { setTrailField } from './v1-trail-field'; // W137
import { v1WoodTrails } from './v1-woodland.ts';

/** For specs (window.__tfWoodTrails). */
export const woodTrailsQa = { trails: 0, metres: 0, verts: 0, list: [] as { id: string; m: number; a: [number, number]; b: [number, number] }[] };
if (typeof window !== 'undefined') (window as unknown as { __tfWoodTrails?: unknown }).__tfWoodTrails = woodTrailsQa;

/** Across the trail (u): bare in the middle, fading into the grass at both edges; a little grain along it (v). */
function trailTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const W = 32, H = 64;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(W, H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, edge = Math.min(u, 1 - u) * 2; // 0 at the edges, 1 in the middle
    const a = Math.min(1, Math.max(0, (edge - 0.08) / 0.55)) * (0.78 + 0.22 * rnd());
    const g = 0.85 + 0.3 * rnd();
    const o = (j * W + i) * 4;
    img.data[o] = Math.round(112 * g);
    img.data[o + 1] = Math.round(86 * g);
    img.data[o + 2] = Math.round(58 * g);
    img.data[o + 3] = Math.round(a * 235);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function v1WoodTrailsMesh(game: Game): THREE.Mesh | null {
  const trails = v1WoodTrails(game.state);
  woodTrailsQa.trails = trails.length;
  woodTrailsQa.metres = Math.round(trails.reduce((s, t) => s + t.length, 0));
  woodTrailsQa.list = trails.map((t) => ({ id: t.id, m: Math.round(t.length), a: [Math.round(t.pts[0]!.x), Math.round(t.pts[0]!.z)], b: [Math.round(t.pts[t.pts.length - 1]!.x), Math.round(t.pts[t.pts.length - 1]!.z)] }));
  woodTrailsQa.verts = 0;
  setTrailField(trails.map((t) => t.pts)); // W137: plants keep off the trails (trodden.ts)
  if (!trails.length) return null;
  const tex = trailTexture();
  if (!tex) return null;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const t of trails) {
    const p = t.pts, half = t.width / 2;
    if (p.length < 2) continue;
    const base = pos.length / 3;
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!;
      const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
      const nx = tz / tl, nz = -tx / tl;
      if (i) s += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.z - p[i - 1]!.z);
      for (const side of [-1, 1]) {
        const x = p[i]!.x + nx * half * side, z = p[i]!.z + nz * half * side;
        pos.push(x, game.heightAt(x, z) + 0.05, z);
        uv.push(side < 0 ? 0 : 1, s / 3);
      }
      if (i) {
        const q = base + (i - 1) * 2;
        idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'tf-wood-trails';
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  woodTrailsQa.verts = pos.length / 3;
  return mesh;
}
