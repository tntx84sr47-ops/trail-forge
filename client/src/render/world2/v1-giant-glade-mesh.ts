/**
 * WORLD W140 V1-GIANT-GLADE — the GPU side of the glades (v1-giant-glade.ts): every glade's fallen log (bark, pale cut
 * ends, a broken-off branch stub) and its wildflower clumps (stems, a few heads in meadow colours) merged into ONE
 * vertex-coloured mesh: one draw call for all glades. The log follows the ground (each end on its own height).
 * QA: window.__tfGlade { glades, logs, flowers, at: [{ id, log, seat, seatYaw }] }.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/index.ts';
import { V1_GLADE, v1Glades } from './v1-giant-glade.ts';

export const gladeQa = { glades: 0, logs: 0, flowers: 0, verts: 0, at: [] as { id: string; log: { x: number; z: number }; seat: { x: number; z: number }; seatYaw: number }[] };
if (typeof window !== 'undefined') (window as unknown as { __tfGlade?: unknown }).__tfGlade = gladeQa;

const HEADS = ['#f4f1e6', '#f2d04a', '#b79ad8', '#e79ab4', '#f4f1e6', '#7fa7e0'];

function colour(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = ng.attributes.position!.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  ng.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return ng;
}

/** A geometry built along +Y (length L, centred), moved to lie from a to b. */
function between(g: THREE.BufferGeometry, a: THREE.Vector3, b: THREE.Vector3): THREE.BufferGeometry {
  const d = new THREE.Vector3().subVectors(b, a);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
}

export function v1GladeMesh(game: Game): THREE.Mesh | null {
  const glades = v1Glades(game.state);
  gladeQa.glades = glades.length;
  gladeQa.at = glades.map((g) => ({ id: g.id, log: g.log, seat: g.seat, seatYaw: g.seatYaw }));
  gladeQa.logs = 0;
  gladeQa.flowers = 0;
  if (!glades.length) return null;
  const G = V1_GLADE, parts: THREE.BufferGeometry[] = [];
  for (const g of glades) {
    // the log: each end on its own ground, sunk a little
    const h = G.logL / 2, r = G.logR;
    const ax = g.log.x - g.axis.x * h, az = g.log.z - g.axis.z * h, bx = g.log.x + g.axis.x * h, bz = g.log.z + g.axis.z * h;
    const a = new THREE.Vector3(ax, game.heightAt(ax, az) + r * 0.85, az), b = new THREE.Vector3(bx, game.heightAt(bx, bz) + r * 0.85, bz);
    const len = a.distanceTo(b);
    parts.push(colour(between(new THREE.CylinderGeometry(r * 0.94, r, len, 10, 1, true), a, b), '#5d4430'));
    // pale cut ends (thin discs just past each end)
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    for (const [p, s] of [[a, -1], [b, 1]] as const) {
      const e0 = p.clone().addScaledVector(dir, s * 0.005), e1 = p.clone().addScaledVector(dir, s * 0.02);
      parts.push(colour(between(new THREE.CylinderGeometry(s > 0 ? r * 0.94 : r, s > 0 ? r * 0.94 : r, 0.015, 10), e0, e1), '#c49a68'));
    }
    // a broken-off branch stub, up and out on the far side from the giant
    const mid = a.clone().lerp(b, 0.72);
    const out = new THREE.Vector3(-(g.giant.x - g.log.x), 0, -(g.giant.z - g.log.z)).normalize();
    const s0 = mid.clone().add(new THREE.Vector3(0, r * 0.6, 0)), s1 = s0.clone().addScaledVector(out, 0.28).add(new THREE.Vector3(0, 0.32, 0));
    parts.push(colour(between(new THREE.CylinderGeometry(0.035, 0.06, s0.distanceTo(s1), 5), s0, s1), '#5d4430'));
    gladeQa.logs++;
    // the flower clumps: a few stems, each with a small head
    for (const f of g.flowers) {
      const y = game.heightAt(f.x, f.z);
      const head = HEADS[Math.floor(f.hue * HEADS.length) % HEADS.length]!;
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + f.hue * 6, rr = 0.07 + 0.05 * ((k * 7) % 3);
        const x = f.x + Math.cos(ang) * rr, z = f.z + Math.sin(ang) * rr, ht = (0.22 + 0.06 * ((k * 5) % 3)) * f.s;
        const stem = new THREE.CylinderGeometry(0.008, 0.012, ht, 3);
        stem.translate(x, y + ht / 2, z);
        parts.push(colour(stem, '#4f7a32'));
        const hd = new THREE.OctahedronGeometry(0.035 * f.s + 0.01, 0); // 24 verts a head: the glades stay light
        hd.scale(1, 0.55, 1);
        hd.translate(x, y + ht, z);
        parts.push(colour(hd, head));
      }
      gladeQa.flowers++;
    }
  }
  const geo = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!geo) return null;
  geo.computeVertexNormals();
  gladeQa.verts = geo.attributes.position!.count;
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'tf-giant-glades';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
