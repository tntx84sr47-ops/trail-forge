/**
 * W150 V1-MEADOW-BLOOM: small wildflowers in the W149 meadow ring round the hero — ox-eye daisies, buttercups and white
 * clover in drifts of one kind — and the switch for the ring's blade colours (bladeTint, in
 * v1-meadow-ring.ts). The game's wet/dry seasons are Florida's (seasons.ts: every other map is always 'dry'), so the
 * temperate family meadow always takes the green, flowering mix (`meadowSeason`). One InstancedMesh for every flower (vertex colours: green stem, yellow eye, white petals tinted per
 * instance by kind), no shadow, with the wind, W111 trodden and W148 trample hooks. `?meadowbloom=0` off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { applyWind } from '../wind';
import { applyTrodden } from './trodden';
import { MeadowCells, type RingBlade } from './v1-meadow-ring-core';
import { FLOWER_LOOK, V1_BLOOM, cellFlowers, type RingFlower, type Season } from './v1-meadow-bloom-core';

export function meadowBloomOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]meadowbloom=0/.test(location.search));
}

export const bloomQa = { flowers: 0, kinds: { daisy: 0, buttercup: 0, clover: 0 } as Record<string, number>, season: '', tinted: 0, ms: 0 };
(globalThis as unknown as { __tfMeadowBloom?: unknown }).__tfMeadowBloom = bloomQa;

/** A flower, unit height (head at y = 1): two crossed stem strips, a leaf pair, a fan of 8 petals round a small eye. */
function flowerGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], pet: number[] = [];
  const stem = [0.3, 0.52, 0.2], leaf = [0.26, 0.48, 0.16], eye = [1, 0.78, 0.1], white = [1, 1, 1];
  const tri = (a: number[], b: number[], c: number[], k: number[], p: number) => {
    pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) { col.push(...k); pet.push(p); }
  };
  const w = 0.008;
  for (const [dx, dz] of [[w, 0], [0, w]]) { // two crossed stem strips
    tri([-dx, 0, -dz], [dx, 0, dz], [dx, 1, dz], stem, 0);
    tri([-dx, 0, -dz], [dx, 1, dz], [-dx, 1, -dz], stem, 0);
  }
  for (const sg of [1, -1]) tri([0, 0.12, 0], [sg * 0.07, 0.3, 0.012], [sg * 0.05, 0.34, -0.012], leaf, 0); // leaves
  const r = 0.06, re = 0.014, y = 1, n = 8;
  const at = (a: number, d: number, up: number) => [Math.cos(a) * d, y + up, Math.sin(a) * d];
  for (let i = 0; i < n; i++) { // petals: a broad strap each, rounded at the tip, cupped up a little
    const a = ((i + 0.5) / n) * Math.PI * 2, w0 = 0.32, w1 = 0.2;
    const i0 = at(a - w0, re, 0), i1 = at(a + w0, re, 0), o0 = at(a - w1, r * 0.92, 0.03), o1 = at(a + w1, r * 0.92, 0.03), tip = at(a, r, 0.035);
    tri(i0, o0, i1, white, 1);
    tri(i1, o0, o1, white, 1);
    tri(o0, tip, o1, white, 1);
  }
  for (let i = 0; i < 6; i++) { // the eye
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
    tri([0, y + 0.012, 0], [Math.cos(a0) * re * 1.2, y + 0.006, Math.sin(a0) * re * 1.2], [Math.cos(a1) * re * 1.2, y + 0.006, Math.sin(a1) * re * 1.2], eye, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('tfPetal', new THREE.Float32BufferAttribute(pet, 1));
  g.computeVertexNormals();
  return g;
}

/** The instance colour tints the petals only (stems, leaves and the eye keep their vertex colours). */
function petalTint(mat: THREE.Material): void {
  const prev = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float tfPetal;')
      .replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
      vColor.xyz /= max(instanceColor.xyz, vec3(0.001));
      vColor.xyz *= mix(vec3(1.0), instanceColor.xyz, tfPetal);
      #endif`);
  };
  mat.customProgramCacheKey = () => `${key}:tf-petal`;
}

/** The family (v1) meadow is temperate: the game's wet/dry seasons are Florida's, so it always blooms. */
export function meadowSeason(_st: { mapId?: string }): Season {
  return 'wet';
}

export interface Bloom {
  mesh: THREE.InstancedMesh;
  lay(x: number, z: number): void;
}

export function v1Bloom(game: Game, keepGround: (b: RingBlade) => boolean): Bloom | null {
  if (!meadowBloomOn()) return null;
  const st = game.state;
  const season = meadowSeason(st);
  const cells = new MeadowCells<RingFlower>(st.seed, 0, keepGround, (cx, cz) => cellFlowers(cx, cz, st.seed, season));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
  applyWind(mat, { height: 0.35, amp: 0.25 });
  applyTrodden(mat, { trample: true });
  petalTint(mat);
  const mesh = new THREE.InstancedMesh(flowerGeometry(), mat, V1_BLOOM.max);
  mesh.name = 'v1-meadow-bloom';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // makes the instance colour buffer
  const arr = mesh.instanceMatrix.array as Float32Array;
  const colArr = mesh.instanceColor!.array as Float32Array;
  return {
    mesh,
    lay(x, z) {
      const t0 = performance.now();
      let i = 0;
      const kinds: Record<string, number> = { daisy: 0, buttercup: 0, clover: 0 };
      cells.ring(x, z, V1_BLOOM.max, (b, f) => {
        const L = FLOWER_LOOK[b.kind];
        const s = L.s * b.s * f, sy = L.h * b.h * f, cy = Math.cos(b.yaw), sn = Math.sin(b.yaw);
        const o = i * 16;
        arr[o] = cy * s; arr[o + 1] = 0; arr[o + 2] = -sn * s; arr[o + 3] = 0;
        arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
        arr[o + 8] = sn * s; arr[o + 9] = 0; arr[o + 10] = cy * s; arr[o + 11] = 0;
        arr[o + 12] = b.x; arr[o + 13] = b.y ?? 0; arr[o + 14] = b.z; arr[o + 15] = 1;
        colArr[i * 3] = L.petal[0]; colArr[i * 3 + 1] = L.petal[1]; colArr[i * 3 + 2] = L.petal[2];
        kinds[b.kind]++;
        i++;
      });
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      bloomQa.flowers = i;
      bloomQa.kinds = kinds;
      bloomQa.season = season;
      bloomQa.ms = +(performance.now() - t0).toFixed(1);
    },
  };
}
