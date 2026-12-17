/**
 * WORLD W116 BROOK-VALLEY — the wet meadow along the v1 brook (rules: shared/world/v1-brook-valley.ts). The ground shader
 * tints the valley floor from the baked field (render/world2/v1-paths-field.ts → terrain.ts TF_V1V); this layer adds its
 * plants: sedge tussocks (a dense mound of thin arching blades, olive to blue-green) and flower clumps (meadowsweet:
 * cream heads on tall stems; marsh marigold: low, glossy, yellow). Instanced with the shared wind, 2 draw calls, on the
 * drawn ground and re-laid with the brook. `applyWetMeadow(mat)`: the grass blades on the wet meadow grow a little taller and
 * a deeper, cooler green (they cover the ground's own tint near the camera). ?valley=0 off (with ?brook=0 too).
 * QA: window.__tfBrookValley.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import type { Brook } from '@shared/world/v1-brook.ts';
import { valleyPlants, type ValleyPlant } from '@shared/world/v1-brook-valley.ts';
import { v1Paths } from '@shared/world/v1-paths.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { applyWind } from '../wind';
import { trampleLayer, type TrampleLayer } from './v1-trample';
import { currentPathField } from './v1-paths-field';

export interface ValleyStats { tussocks: number; flowers: number; ms: number }

export const valleyOff = (): boolean => /[?&]valley=0/.test(globalThis.location?.search ?? '');

/** A tussock: ~22 thin blades arching out from a tight base (unit size; vertex colours darker at the base). */
function tussockGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const n = 22;
  for (let b = 0; b < n; b++) {
    const a = b * 2.39996 + Math.sin(b * 1.7) * 0.3;
    const r0 = 0.03 + 0.07 * ((b * 7) % 11) / 11;
    const h = 0.42 + 0.3 * ((b * 5) % 9) / 9;
    const out = 0.18 + 0.22 * ((b * 3) % 7) / 7; // how far the tip arches out
    const w = 0.018;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = -sa * w, nz = ca * w;
    const base = pos.length / 3;
    const seg = 3;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg;
      const rr = r0 + out * t * t;
      const y = h * Math.sin(t * Math.PI * 0.5) * (1 - 0.25 * t * t);
      const k = 1 - t * 0.8; // taper
      pos.push(ca * rr - nx * k, y, sa * rr - nz * k, ca * rr + nx * k, y, sa * rr + nz * k);
      const g = 0.55 + 0.45 * t; // dark at the base, light at the tips
      const blue = ((b * 13) % 5) / 5; // some blades blue-green (sedge), some olive
      for (let e = 0; e < 2; e++) col.push(g * (0.4 - 0.08 * blue), g * (0.52 + 0.02 * blue), g * (0.24 + 0.12 * blue));
    }
    for (let s = 0; s < seg; s++) {
      const i0 = base + s * 2;
      idx.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flower clump: 7 stems with leaves at the foot and a small round head on each (unit size; heads white, tinted per instance). */
function flowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, r: number, gg: number, b: number): THREE.BufferGeometry => {
    const n = g.attributes.position.count;
    const c: number[] = [];
    for (let i = 0; i < n; i++) c.push(r, gg, b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g.index ? g.toNonIndexed() : g;
  };
  for (let s = 0; s < 7; s++) {
    const a = s * 2.39996, r = 0.05 + 0.12 * ((s * 5) % 7) / 7, h = 0.55 + 0.35 * ((s * 3) % 5) / 5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const stem = new THREE.CylinderGeometry(0.008, 0.012, h, 3, 1);
    stem.translate(x, h / 2, z);
    parts.push(paint(stem, 0.3, 0.45, 0.18));
    // the head: a loose ball (white: the instance colour makes it cream or yellow)
    const head = new THREE.IcosahedronGeometry(0.055 + 0.03 * ((s * 7) % 3) / 3, 0);
    head.scale(1.2, 0.8, 1.2);
    head.translate(x * 1.15, h + 0.02, z * 1.15);
    parts.push(paint(head, 1, 1, 1));
    // a leaf at the foot
    const leaf = new THREE.PlaneGeometry(0.06, 0.22, 1, 1);
    leaf.rotateX(-0.9);
    leaf.rotateY(a);
    leaf.translate(x * 0.6, 0.08, z * 0.6);
    parts.push(paint(leaf, 0.26, 0.42, 0.16));
  }
  const pos: number[] = [], col: number[] = [];
  for (const p of parts) {
    pos.push(...(p.attributes.position.array as Float32Array));
    col.push(...(p.attributes.color.array as Float32Array));
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The plan for a game's brooks. */
export function valleyOf(game: Game, brooks: readonly Brook[]): ValleyPlant[] {
  const st = game.state;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const built = [...(st.builds ?? []), ...(st.farms ?? [])].map((b) => ({ x: b.x, z: b.z }));
  return valleyPlants(brooks, st.seed, { camp: st.camp, villages, built, paths: v1Paths(c, st.seed, villages) }, c.heightAt, c.waterLevel);
}

/** Add the wet-meadow plants to the brook group; `follow` re-lays them when the brook re-lays (`relaid` changes). */
export function addBrookValley(group: THREE.Group, game: Game, brooks: readonly Brook[], drawnAt: (x: number, z: number) => number, relaid: () => number): { stats: ValleyStats; follow: () => void } {
  const stats: ValleyStats = { tussocks: 0, flowers: 0, ms: 0 };
  const qa = { stats, plants: [] as ValleyPlant[] };
  (globalThis as unknown as { __tfBrookValley?: unknown }).__tfBrookValley = qa;
  if (valleyOff()) return { stats, follow: () => {} };
  const t0 = performance.now();
  const plants = valleyOf(game, brooks);
  qa.plants = plants;
  const sets: { mesh: THREE.InstancedMesh; list: ValleyPlant[]; trample: TrampleLayer }[] = [];
  const tint = new THREE.Color();
  for (const kind of ['tussock', 'flower'] as const) {
    const list = plants.filter((p) => p.kind === kind);
    if (!list.length) continue;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'flower' ? 0.7 : 0.92, metalness: 0, side: THREE.DoubleSide });
    applyWind(mat, { height: kind === 'tussock' ? 0.7 : 1.0, amp: kind === 'tussock' ? 0.12 : 0.18 });
    const mesh = new THREE.InstancedMesh(kind === 'tussock' ? tussockGeometry() : flowerGeometry(), mat, list.length);
    mesh.name = kind === 'tussock' ? 'brook-valley-tussocks' : 'brook-valley-flowers';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    list.forEach((p, i) => {
      if (kind === 'flower') {
        // meadowsweet: cream; marsh marigold: buttercup yellow (the instance colour tints the white heads; stems a little too)
        if (p.hue === 0) tint.setRGB(0.98, 0.95, 0.82); else tint.setRGB(1, 0.86, 0.22);
      } else {
        const j = 0.85 + 0.3 * ((Math.sin(p.x * 3.7 + p.z * 1.3) + 1) / 2);
        tint.setRGB(j, j, j * (0.95 + 0.1 * p.wet));
      }
      mesh.setColorAt(i, tint);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const trample = trampleLayer(mesh, game); // W147: bent where the family walks through
    mesh.onBeforeRender = () => trample.tick();
    sets.push({ mesh, list, trample });
    group.add(mesh);
  }
  const lay = (): void => {
    for (const { list, trample } of sets) {
      trample.relay(list.map((p) => {
        const s = p.kind === 'flower' && p.hue === 1 ? p.s * 0.55 : p.s; // marsh marigold stays low
        return { x: p.x, y: drawnAt(p.x, p.z) - 0.03, z: p.z, yaw: p.yaw, sx: s, sy: s, sz: s };
      }));
    }
  };
  let laid = relaid();
  lay();
  stats.tussocks = plants.filter((p) => p.kind === 'tussock').length;
  stats.flowers = plants.length - stats.tussocks;
  stats.ms = +(performance.now() - t0).toFixed(1);
  return {
    stats,
    follow: () => {
      const r = relaid();
      if (r !== laid) { laid = r; lay(); }
    },
  };
}

/** W116 at full wet meadow: the blades' colour multiplier and extra height. */
export const WET_MEADOW = { tint: [0.58, 0.76, 0.72] as const, taller: 0.35 } as const;

const wetDone = new WeakSet<THREE.Material>();

/**
 * Grass blades on the brook's wet meadow: taller and a deeper, cooler green (vertex texture read of the valley field at
 * each blade's root, like W111 trodden). Chain after applyWind / applyTrodden. No-op without a valley field.
 */
export function applyWetMeadow(mat: THREE.Material): void {
  if (valleyOff() || wetDone.has(mat)) return;
  wetDone.add(mat);
  const prev = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    const v = currentPathField?.valley;
    if (!v) return;
    shader.uniforms.uWmTex = { value: v.tex };
    shader.uniforms.uWmRect = { value: v.rect };
    const t = WET_MEADOW.tint;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform sampler2D uWmTex;
      uniform vec4 uWmRect;
      varying float vWm;`);
    const grow = `
      {
        #ifdef USE_INSTANCING
        vec2 wmOrg = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #else
        vec2 wmOrg = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #endif
        vWm = smoothstep(0.05, 0.9, texture2D(uWmTex, (wmOrg - uWmRect.xy) * uWmRect.zw).r);
        transformed.y *= 1.0 + ${WET_MEADOW.taller.toFixed(2)} * vWm;
      }`;
    if (shader.vertexShader.includes('#include <project_vertex>')) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `${grow}\n#include <project_vertex>`);
    else shader.vertexShader = shader.vertexShader.replace('vec4 mvPosition = vec4( transformed, 1.0 );', `${grow}\nvec4 mvPosition = vec4( transformed, 1.0 );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWm;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(vec3(1.0), vec3(${t[0].toFixed(2)}, ${t[1].toFixed(2)}, ${t[2].toFixed(2)}), vWm);`);
  };
  mat.customProgramCacheKey = () => `${key}:tf-wetmeadow`;
  mat.needsUpdate = true;
}
