/**
 * W149 V1-MEADOW-RING: a dense ring of grass blades round the hero on the family (v1) world. The far meadow's blades
 * (terrain.ts createGrass) are spread over the whole map, so close up the meadow read as ground texture; this ring puts
 * 3–12 blades per square metre (by quality) within 18 m of the hero, shrinking to nothing at the edge, re-laid as the
 * hero walks (blades fixed per world cell, so nothing pops). Same blade and material hooks as the far meadow: wind, W111
 * trodden (none on paths, desire lines or trails), W146 verge, W116 wet meadow, W148 trample, and the grass blade art.
 * One InstancedMesh, no shadow, a blade cap. Off with battery saver; `?meadowring=0` off. QA: window.__tfMeadowRing.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { brookDist, v1BrooksOf } from '@shared/world/v1-brook.ts';
import { applyWind } from '../wind';
import { applyGrassArt } from '../gfx-live';
import { animationGround } from '../../actors/grounding';
import { applyTrodden } from './trodden';
import { applyWetMeadow } from './v1-brook-valley';
import { trampleMeadow } from './v1-trample';
import { MeadowCells, V1_MEADOW_RING, type RingBlade } from './v1-meadow-ring-core';

export function meadowRingOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]meadowring=0/.test(location.search));
}

const qa = { perM2: 0, shown: 0, cells: 0, built: 0, lays: 0, ms: 0 };
(globalThis as unknown as { __tfMeadowRing?: unknown }).__tfMeadowRing = qa;

export function v1MeadowRing(game: Game): THREE.InstancedMesh | null {
  const st = game.state;
  if (!meadowRingOn() || st.worldV === 2 || st.mapId === 'florida' || st.batterySaver) return null;
  const R = V1_MEADOW_RING;
  const perM2 = R.perM2[st.quality] ?? R.perM2.medium;
  qa.perM2 = perM2;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const brooks = v1BrooksOf(st);
  const villages = (st.villages ?? []).map((v) => ({ x: v.center.x, z: v.center.z, r: v.radius * 0.55 }));
  const camp = st.camp;
  const cells = new MeadowCells(st.seed, perM2, (b: RingBlade) => {
    const h = c.heightAt(b.x, b.z);
    if (h < c.waterLevel + 0.12) return false; // the lake and the river
    if (Math.hypot(b.x - camp.x, b.z - camp.z) < 3.5) return false; // the camp's hearth ring
    if (villages.some((v) => Math.hypot(b.x - v.x, b.z - v.z) < v.r)) return false; // village yards
    if (brooks.length && brookDist(brooks, b.x, b.z) < 0.5) return false; // the brook's own bed
    b.y = (animationGround()?.heightAt(b.x, b.z) ?? game.heightAt(b.x, b.z)) - 0.02;
    return true;
  });

  // the far meadow's blade and material (terrain.ts createGrass), so the ring blends into it
  const blade = new THREE.PlaneGeometry(0.12, 0.55, 1, 2);
  blade.translate(0, 0.275, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x58a040, side: THREE.DoubleSide, roughness: 1 });
  applyWind(mat, { height: 0.55, amp: 0.4, grass: true });
  applyTrodden(mat, { verge: true, trample: true });
  applyWetMeadow(mat);
  const mesh = new THREE.InstancedMesh(blade, mat, R.max);
  mesh.name = 'v1-meadow-ring';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // laid round the hero
  mesh.count = 0;
  applyGrassArt(mesh); // the same blade shape and tint as the far meadow
  trampleMeadow(mesh, game); // keep the W148 trample texture fresh while the ring draws

  const arr = mesh.instanceMatrix.array as Float32Array;
  let at: { x: number; z: number } | null = null;
  const lay = (x: number, z: number): void => {
    const t0 = performance.now();
    qa.shown = 0;
    const n = cells.ring(x, z, R.max, (b, f) => {
      const o = qa.shown * 16;
      const s = b.s * f, sy = b.s * b.h * f, cy = Math.cos(b.yaw), sn = Math.sin(b.yaw);
      arr[o] = cy * s; arr[o + 1] = 0; arr[o + 2] = -sn * s; arr[o + 3] = 0;
      arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = sn * s; arr[o + 9] = 0; arr[o + 10] = cy * s; arr[o + 11] = 0;
      arr[o + 12] = b.x; arr[o + 13] = b.y ?? 0; arr[o + 14] = b.z; arr[o + 15] = 1;
      qa.shown++;
    });
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    at = { x, z };
    qa.shown = n;
    qa.cells = cells.size;
    qa.built = cells.built;
    qa.lays++;
    qa.ms = +(performance.now() - t0).toFixed(1);
  };
  const prev = mesh.onBeforeRender;
  mesh.onBeforeRender = function (...args) {
    const p = st.player.position;
    if (!at || Math.hypot(p.x - at.x, p.z - at.z) > R.refreshM) lay(p.x, p.z);
    prev.apply(this, args);
  };
  lay(st.player.position.x, st.player.position.z);
  return mesh;
}
