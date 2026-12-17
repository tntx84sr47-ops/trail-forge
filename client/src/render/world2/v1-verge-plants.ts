/**
 * WORLD W146 V1-VERGE — the verge's own plants, drawn (placement: v1-verge.ts vergeSpots). On the family (v1) world
 * tussocks of tall grass gone to seed line both sides of every W106 footpath and W134 wood trail, just past the trodden
 * strip, where nobody treads or grazes. One instanced mesh (one draw call, no shadow pass), filled with the clumps near
 * the hero and re-filled as the hero walks on. ?verge=0 off. QA: window.__tfVerge { spots, shown, fills }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1Paths } from '@shared/world/v1-paths.ts';
import { brookDist, v1BrooksOf } from '@shared/world/v1-brook.ts';
import { applyWind } from '../wind';
import { animationGround } from '../../actors/grounding';
import { troddenAt } from './trodden';
import { v1WoodTrails } from './v1-woodland';
import { V1_VERGE_PLANTS, vergeNear, vergeOn, vergeSpots, type VergeSpot } from './v1-verge';
import { trampleLayer, type TrampleBase } from './v1-trample';

export const vergeQa = { spots: 0, shown: 0, fills: 0, ms: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfVerge?: unknown }).__tfVerge = vergeQa;

/** A verge clump (unit size): a dozen arching grass blades, yellow-green, and three tall seed stalks with straw-gold heads. */
function clumpGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], ca: number[], cb: number[]) => {
    const i = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    col.push(...ca, ...ca, ...cb, ...cb);
    idx.push(i, i + 1, i + 3, i, i + 3, i + 2);
  };
  const n = 12;
  for (let k = 0; k < n; k++) {
    const ang = k * 2.39996 + Math.sin(k * 1.3) * 0.4;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const h = 0.5 + 0.32 * ((k * 5) % 7) / 7, out = 0.12 + 0.2 * ((k * 3) % 5) / 5, w = 0.022;
    const r0 = 0.02 + 0.04 * ((k * 7) % 5) / 5;
    const seg = 2;
    for (let s = 0; s < seg; s++) {
      const t0 = s / seg, t1 = (s + 1) / seg;
      const at = (t: number) => { const rr = r0 + out * t * t, y = h * Math.sin(t * Math.PI * 0.5); return [ca * rr, y, sa * rr]; };
      const p0 = at(t0), p1 = at(t1), k0 = w * (1 - t0 * 0.8), k1 = w * (1 - t1 * 0.8);
      const g0 = 0.6 + 0.4 * t0, g1 = 0.6 + 0.4 * t1;
      const c0 = [0.42 * g0, 0.55 * g0, 0.2 * g0], c1 = [0.5 * g1 + 0.08 * t1, 0.6 * g1, 0.2 * g1]; // yellow-green, paler up the blade
      quad([p0[0]! - sa * k0, p0[1]!, p0[2]! + ca * k0], [p0[0]! + sa * k0, p0[1]!, p0[2]! - ca * k0], [p1[0]! - sa * k1, p1[1]!, p1[2]! + ca * k1], [p1[0]! + sa * k1, p1[1]!, p1[2]! - ca * k1], c0, c1);
    }
  }
  // seed stalks: thin straight stems leaning a little out, each with a long golden head
  for (let k = 0; k < 3; k++) {
    const ang = 0.7 + k * 2.1, ca = Math.cos(ang), sa = Math.sin(ang);
    const h = 0.82 + 0.16 * k / 2, lean = 0.1 + 0.05 * k, w = 0.008;
    const top = [ca * lean, h, sa * lean];
    const stem = [0.55, 0.6, 0.3], straw = [0.86, 0.72, 0.38];
    quad([-sa * w, 0.05, ca * w], [sa * w, 0.05, -ca * w], [top[0]! - sa * w, top[1]! - 0.12, top[2]! + ca * w], [top[0]! + sa * w, top[1]! - 0.12, top[2]! - ca * w], stem, stem);
    const hw = 0.028, hb = top[1]! - 0.16; // the head: two crossed narrow diamonds
    for (const [dx, dz] of [[-sa, ca], [ca, sa]] as const) {
      const i = pos.length / 3;
      pos.push(top[0]! * 0.85, hb, top[2]! * 0.85, top[0]! + dx * hw, hb + 0.08, top[2]! + dz * hw, top[0]! - dx * hw, hb + 0.08, top[2]! - dz * hw, top[0]! * 1.05, top[1]! + 0.02, top[2]! * 1.05);
      for (let e = 0; e < 4; e++) col.push(...straw);
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Every verge spot of this world (footpaths and wood trails), keeping off other paths, the camp, villages, water. */
export function v1VergeSpotsOf(game: Game): VergeSpot[] {
  const st = game.state;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const P = V1_VERGE_PLANTS;
  const lines = [
    ...v1Paths(c, st.seed, villages).map((p) => ({ id: p.id, pts: p.pts, c0: p.width / 2 + P.foot.c0, c1: p.width / 2 + P.foot.c1 })),
    ...v1WoodTrails(st).map((t) => ({ id: t.id, pts: t.pts, c0: P.trail.c0, c1: P.trail.c1 })),
  ];
  const brooks = v1BrooksOf(st);
  return vergeSpots(lines, st.seed, (x, z) =>
    troddenAt(x, z) < 0.05 && Math.hypot(x - st.camp.x, z - st.camp.z) > 12 && !villages.some((v) => Math.hypot(x - v.x, z - v.z) < v.r)
    && c.heightAt(x, z) > c.waterLevel + 0.15 && brookDist(brooks, x, z) > 0.8);
}

export function v1VergePlants(game: Game): THREE.InstancedMesh | null {
  if (!vergeOn() || game.state.worldV === 2) return null;
  const t0 = performance.now();
  const spots = v1VergeSpotsOf(game);
  vergeQa.spots = spots.length;
  vergeQa.ms = +(performance.now() - t0).toFixed(1);
  if (!spots.length) return null;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  applyWind(mat, { height: 1.0, amp: 0.22 });
  const mesh = new THREE.InstancedMesh(clumpGeometry(), mat, V1_VERGE_PLANTS.max);
  mesh.name = 'v1-verge';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // its own near-the-hero fill does the culling
  mesh.count = 0;
  const tint = new THREE.Color();
  const trample = trampleLayer(mesh, game); // W147: bent where the family walks through
  let at: { x: number; z: number } | null = null;
  const fill = (x: number, z: number) => {
    const near = vergeNear(spots, x, z);
    const ground = animationGround();
    const bases: TrampleBase[] = [];
    near.forEach((s, i) => {
      const sy = s.s * (0.9 + 0.25 * s.tone);
      bases.push({ x: s.x, y: (ground?.heightAt(s.x, s.z) ?? game.heightAt(s.x, s.z)) - 0.02, z: s.z, yaw: s.yaw, sx: s.s, sy, sz: s.s });
      const j = 0.88 + 0.22 * s.tone;
      mesh.setColorAt(i, tint.setRGB(j, j * (0.97 + 0.05 * s.tone), j * 0.92));
    });
    trample.relay(bases);
    mesh.count = near.length;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    at = { x, z };
    vergeQa.shown = near.length;
    vergeQa.fills++;
  };
  mesh.onBeforeRender = () => {
    const p = game.state.player.position;
    if (!at || Math.hypot(p.x - at.x, p.z - at.z) > V1_VERGE_PLANTS.refreshM) fill(p.x, p.z);
    trample.tick();
  };
  const p = game.state.player.position;
  fill(p.x, p.z);
  return mesh;
}
