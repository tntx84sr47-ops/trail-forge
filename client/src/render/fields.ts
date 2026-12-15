/**
 * GFX-FIELDS (LIVEOPS, placement in fields-model.ts): the patchwork of crop fields round the Meadow village on Moontrail v2
 * worlds. Every field is a grid draped on the ground at its crop height (2 m cells) with a skirt of stalks round its edge,
 * all merged into one mesh: 1 draw. A per-material onBeforeCompile on its MeshStandardMaterial adds drill rows (fading with
 * distance, no moiré) and the wind running across the tall crops as brighter gust bands (fx.time + windU). Lit, fogged and
 * shadowed like the ground. Walk-through (crops are soft), nothing saved. ?fields=0 off.
 * GFX-FIELDS-2 (harvest life): stooks stand in rows on the reaped stubble (one instanced mesh, 1 draw in view), poppies and
 * cornflowers grow among the edge stalks and as specks near the crop edges (shader only), and the edge stalks part round
 * the player wading in (uTfPlayer).
 * GFX-FIELDS-3 (trampled trails): where the hero, a member or a horse waded through a standing crop a lodged lane stays
 * (paler flattened straw, darker walls, no edge stalks) and stands up again over ~15 min. One R8 mask (TrampleMask) over
 * the crops, stamped from the hero and WORLD's live trail.dots (read only), uploaded ≤4×/s while it changes; 0 draws.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { millSite } from './windmill-model.ts';
import { CROP_COL, CROP_H, cropAt, fieldLayout, fieldPoint, fieldsOn, FLOWER_SHARE, hash01, MAP_ID, stookSpots, TrampleMask, type Field, type FieldEnv, type Stook } from './fields-model.ts';
import { trail } from './world2/tracks-store.ts';

const CELL = 2;

/** One geometry for all fields: tops (aWave 1 for standing crops) + edge skirts (aWave 0). aRow = metres across the rows. */
export function fieldsGeometry(fields: readonly Field[], heightAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], wave: number[] = [], row: number[] = [], edge: number[] = [], idx: number[] = [];
  fields.forEach((f, fi) => {
    const h = CROP_H[f.crop];
    const base = CROP_COL[f.crop];
    const tall = h > 0.3 ? 1 : 0;
    const nu = Math.max(1, Math.round(f.len / CELL)), nv = Math.max(1, Math.round(f.wid / CELL));
    const top = (u: number, v: number): [number, number, number] => {
      const p = fieldPoint(f, u, v);
      return [p.x, heightAt(p.x, p.z) + h, p.z];
    };
    const tint = 0.9 + 0.2 * hash01(fi, 77);
    const start = pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = -f.len / 2 + (f.len * i) / nu, v = -f.wid / 2 + (f.wid * j) / nv;
      pos.push(...top(u, v));
      const k = tint * (0.94 + 0.12 * hash01(fi * 997 + i, j)); // patchy ripening
      col.push(base[0] * k, base[1] * k, base[2] * k);
      wave.push(tall);
      row.push(v);
      edge.push(Math.min(f.len / 2 - Math.abs(u), f.wid / 2 - Math.abs(v)));
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = start + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    if (h < 0.1) return;
    // skirt: the crop's side seen from outside the field, stalks darker toward the ground
    const ring: [number, number][] = [];
    for (let i = 0; i <= nu; i++) ring.push([-f.len / 2 + (f.len * i) / nu, -f.wid / 2]);
    for (let j = 1; j <= nv; j++) ring.push([f.len / 2, -f.wid / 2 + (f.wid * j) / nv]);
    for (let i = nu - 1; i >= 0; i--) ring.push([-f.len / 2 + (f.len * i) / nu, f.wid / 2]);
    for (let j = nv - 1; j >= 0; j--) ring.push([-f.len / 2, -f.wid / 2 + (f.wid * j) / nv]);
    const s0 = pos.length / 3;
    let per = 0;
    ring.forEach(([u, v], k) => {
      if (k > 0) per += Math.hypot(u - ring[k - 1]![0], v - ring[k - 1]![1]);
      const p = fieldPoint(f, u, v);
      const g = heightAt(p.x, p.z);
      pos.push(p.x, g + h, p.z, p.x, g - 0.15, p.z);
      col.push(base[0] * tint, base[1] * tint, base[2] * tint, base[0] * 0.45, base[1] * 0.5, base[2] * 0.4);
      wave.push(-1, -1); // skirt: stalk streaks, no gusts
      row.push(per, per);
      edge.push(0, 0);
    });
    for (let k = 0; k < ring.length - 1; k++) {
      const a = s0 + k * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWave', new THREE.Float32BufferAttribute(wave, 1));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(row, 1));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}


/** Ear cards round the edges of the standing crops (the ragged silhouette the flat crop top cannot give): one per ~0.5 m. */
export interface EarCard { x: number; y: number; z: number; yaw: number; h: number; tint: number; col: readonly [number, number, number] }
export function earCards(fields: readonly Field[], heightAt: (x: number, z: number) => number): EarCard[] {
  const out: EarCard[] = [];
  fields.forEach((f, fi) => {
    const h = CROP_H[f.crop];
    if (h < 0.3) return;
    const sides: [number, number, number, number, number][] = [ // u0, v0, du, dv, outward yaw offset
      [-f.len / 2, -f.wid / 2, 1, 0, Math.PI], [f.len / 2, -f.wid / 2, 0, 1, -Math.PI / 2], [f.len / 2, f.wid / 2, -1, 0, 0], [-f.len / 2, f.wid / 2, 0, -1, Math.PI / 2],
    ];
    sides.forEach(([u0, v0, du, dv, off], si) => {
      const L = du !== 0 ? f.len : f.wid;
      for (let t = 0.25, k = 0; t < L; t += 0.5, k++) {
        const r = hash01(fi * 4 + si, k, 31);
        const p = fieldPoint(f, u0 + du * t + dv * 0, v0 + dv * t);
        out.push({ x: p.x, y: heightAt(p.x, p.z), z: p.z, yaw: f.yaw + Math.PI / 2 + off + (r - 0.5) * 0.5, h: h + 0.08 + 0.22 * r, tint: hash01(fi, k, si), col: CROP_COL[f.crop] });
      }
    });
  });
  return out;
}

/** GFX-FIELDS-3: the «nothing trampled» mask (1 texel) while a world has no standing crop. */
const BLANK = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType);
BLANK.needsUpdate = true;
const blankMask = (): THREE.DataTexture => BLANK;

/**
 * One stook (unit scale, ~1.4 m tall): eight sheaves in four leaning pairs along local x, butts splayed out on the
 * stubble, heads meeting over the ridge, each with a darker tie band; a dark skirt on the ground stands in for its shadow
 * and contact. Vertex colours carry the straw; aStraw (angle round the sheaf) drives the stalk streaks in the shader.
 */
export function stookGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], straw: number[] = [], idx: number[] = [];
  const SIDES = 7;
  const rings: [number, number, number][] = [ // t along the sheaf, radius, colour factor
    [0, 0.18, 0.55], [0.12, 0.15, 0.8], [0.5, 0.11, 1.0], [0.56, 0.095, 0.5], [0.62, 0.11, 1.0], [0.8, 0.2, 1.12], [0.93, 0.16, 1.08], [1.0, 0.035, 0.95],
  ];
  const base: [number, number, number] = [0.5, 0.37, 0.13];
  const head: [number, number, number] = [0.55, 0.45, 0.2];
  const skirt = (cx: number, r0: number, r1: number, k0: number, k1: number): void => {
    const s0 = pos.length / 3;
    const st = CROP_COL.stubble;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pos.push(cx + Math.cos(a) * r0 * 1.6, 0.025, Math.sin(a) * r0, cx + Math.cos(a) * r1 * 1.6, 0.012, Math.sin(a) * r1);
      col.push(st[0] * k0, st[1] * k0, st[2] * k0, st[0] * k1, st[1] * k1, st[2] * k1);
      straw.push(-1, -1);
    }
    for (let i = 0; i < 12; i++) {
      const a = s0 + i * 2, b = s0 + ((i + 1) % 12) * 2;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const c = pos.length / 3; // centre fan
    pos.push(cx, 0.025, 0); col.push(st[0] * k0 * 0.8, st[1] * k0 * 0.8, st[2] * k0 * 0.8); straw.push(-1);
    for (let i = 0; i < 12; i++) idx.push(c, s0 + ((i + 1) % 12) * 2, s0 + i * 2);
  };
  skirt(0, 0.75, 1.25, 0.42, 0.95);
  const LEN = 1.45;
  [-0.6, -0.2, 0.2, 0.6].forEach((x, pi) => [-1, 1].forEach((side) => {
    const foot = new THREE.Vector3(x + (pi % 2 ? 0.03 : -0.03) * side, 0, 0.42 * side);
    const top = new THREE.Vector3(x * 0.85, LEN * 0.97, 0.04 * side);
    const ax = top.clone().sub(foot).normalize();
    const e1 = new THREE.Vector3(1, 0, 0).sub(ax.clone().multiplyScalar(ax.x)).normalize();
    const e2 = ax.clone().cross(e1).normalize();
    const L = top.distanceTo(foot);
    const s0 = pos.length / 3;
    rings.forEach(([t, r, k], ri) => {
      const c = foot.clone().addScaledVector(ax, t * L);
      const tone = ri >= 5 ? head : base;
      for (let i = 0; i <= SIDES; i++) {
        const a = (i / SIDES) * Math.PI * 2;
        const rr = r * (1 + 0.12 * Math.sin(a * 3 + pi + side)); // never a perfect cylinder
        const p = c.clone().addScaledVector(e1, Math.cos(a) * rr).addScaledVector(e2, Math.sin(a) * rr);
        pos.push(p.x, p.y, p.z);
        col.push(tone[0] * k, tone[1] * k, tone[2] * k);
        straw.push((i / SIDES) * 14 + pi * 3.1 + (side > 0 ? 1.7 : 0));
      }
    });
    for (let ri = 0; ri < rings.length - 1; ri++) for (let i = 0; i < SIDES; i++) {
      const a = s0 + ri * (SIDES + 1) + i, b = a + 1, c = a + SIDES + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aStraw', new THREE.Float32BufferAttribute(straw, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Fields {
  /** For specs (window.__tfFields). */
  readonly info = { fields: [] as Field[], hidden: false, gust: 1, ears: 0, stooks: 0, showStooks: true, flowers: true, part: true, trample: true, trampled: false };
  readonly mesh: THREE.Mesh;
  readonly ears: THREE.InstancedMesh;
  readonly stooks: THREE.InstancedMesh;
  private on: boolean;
  private key = '';
  private u = { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: { value: 1 }, uTfPlayer: { value: new THREE.Vector3(0, -1e4, 0) }, uTfFlowers: { value: 1 },
    uTfTrample: { value: blankMask() as THREE.Texture }, uTfTrBox: { value: new THREE.Vector4(0, 0, 1, 0) } };
  private mask: TrampleMask | null = null;
  private trT = 0;
  private upT = 0;
  private recT = 0;
  private dirty = false;
  private last = 0;

  constructor(scene: THREE.Scene, search: string) {
    this.on = fieldsOn(search);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aWave;\nattribute float aRow;\nattribute float aEdge;\nvarying float vTfWave;\nvarying float vTfRow;\nvarying float vTfEdge;\nvarying vec3 vTfWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTfWave = aWave;\nvTfRow = aRow;\nvTfEdge = aEdge;\nvTfWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nfloat tfFieldHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat tfFieldNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(tfFieldHash(i), tfFieldHash(i + vec2(1.0, 0.0)), u.x), mix(tfFieldHash(i + vec2(0.0, 1.0)), tfFieldHash(i + vec2(1.0, 1.0)), u.x), u.y); }\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nuniform float uTfFlowers;\nuniform vec3 uTfPlayer;\nuniform sampler2D uTfTrample;\nuniform vec4 uTfTrBox;\nvarying float vTfWave;\nvarying float vTfRow;\nvarying float vTfEdge;\nvarying vec3 vTfWp;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    // drill rows every 0.55 m, faded out where a pixel spans more than a row (no moire at distance)
    float fw = fwidth(vTfRow);
    float near = clamp(1.0 - fw / 0.35, 0.0, 1.0);
    if (vTfWave < -0.5) {
      // the crop's side: stalks every ~9 cm, dark gaps between them, ears brighter at the top
      float st = 0.5 + 0.5 * cos(vTfRow * 70.0 + tfFieldNoise(vec2(vTfRow * 9.0, 0.0)) * 6.0);
      diffuseColor.rgb *= mix(1.0, 0.55 + 0.6 * st, clamp(1.0 - fw / 0.06, 0.0, 1.0));
    } else {
      float rows = 0.5 + 0.5 * cos(vTfRow * 11.42);
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.2 * rows, near);
      // patchy ripening and lodged / thin spots (two octaves of value noise on the ground plane)
      float n1 = tfFieldNoise(vTfWp.xz * 0.09), n2 = tfFieldNoise(vTfWp.xz * 0.45 + 7.0), n3 = tfFieldNoise(vTfWp.xz * 2.3 + 3.0);
      diffuseColor.rgb *= 0.78 + 0.32 * n1 + 0.12 * (n2 - 0.5) + 0.16 * (n3 - 0.5) * near;
      // headland: the trampled, weedier strip round every field reads its outline from afar
      diffuseColor.rgb *= mix(vec3(0.62, 0.7, 0.55), vec3(1.0), smoothstep(0.2, 2.4, vTfEdge + (n2 - 0.5) * 0.8));
      // field weeds: poppies and cornflowers thin out from the edge into the crop (only where a pixel is smaller than a bloom)
      if (vTfWave > 0.5 && uTfFlowers > 0.5) {
        vec2 c = vTfWp.xz * 7.0;
        vec2 ci = floor(c);
        float hh = tfFieldHash(ci + 17.0);
        float dens = 0.08 * (1.0 - smoothstep(0.4, 3.5, vTfEdge)) + 0.003;
        float bloom = smoothstep(0.24, 0.12, length(fract(c) - 0.5 - (vec2(tfFieldHash(ci + 3.0), tfFieldHash(ci + 5.0)) - 0.5) * 0.4));
        float vis = clamp(1.0 - fwidth(c.x) / 0.3, 0.0, 1.0) * 0.85;
        if (hh < dens) diffuseColor.rgb = mix(diffuseColor.rgb, tfFieldHash(ci + 9.0) < 0.7 ? vec3(0.46, 0.04, 0.025) : vec3(0.08, 0.13, 0.45), bloom * vis);
      }
    }
    // trampled lanes: the lodged straw lies flat and pale, the standing crop's wall along the lane is in shadow
    if (vTfWave > 0.5 && uTfTrBox.w > 0.5) {
      float tr = texture(uTfTrample, (vTfWp.xz - uTfTrBox.xy) * uTfTrBox.z).r;
      float flat_ = smoothstep(0.45, 0.8, tr);
      float wall = smoothstep(0.08, 0.3, tr) * (1.0 - flat_);
      float streak = 0.88 + 0.24 * tfFieldNoise(vTfWp.xz * vec2(3.0, 0.7) + 11.0);
      diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.45 * wall), diffuseColor.rgb * vec3(1.22, 1.12, 0.86) * streak, flat_);
    }
    // wading in: round the player the crop is pushed apart (dark stalks inside), the bent ears make a paler rim
    if (vTfWave > 0.5) {
      float dp = length(vTfWp.xz - uTfPlayer.xz) * (abs(vTfWp.y - uTfPlayer.y) < 2.5 ? 1.0 : 99.0);
      diffuseColor.rgb *= mix(0.3, 1.0, smoothstep(0.35, 0.95, dp)) * (1.0 + 0.28 * smoothstep(0.75, 1.05, dp) * (1.0 - smoothstep(1.05, 1.7, dp)));
    }
    // wind over the standing crop: gust bands run downwind, the bent ears show their paler side
    vec2 wd = normalize(uTfWind + vec2(1e-4));
    float along = dot(vTfWp.xz, wd);
    float across = dot(vTfWp.xz, vec2(-wd.y, wd.x));
    float sp = 2.2 + 4.0 * uTfStr;
    float g = sin(along * 0.16 - uTfTime * sp * 0.55 + sin(across * 0.05) * 1.7);
    g = smoothstep(0.35, 1.0, g) * (0.6 + 0.4 * sin(across * 0.11 + uTfTime * 0.3));
    diffuseColor.rgb *= 1.0 + max(vTfWave, 0.0) * uTfGust * (0.3 * g - 0.05);
  }`);
    };
    mat.customProgramCacheKey = () => 'tf-fields';
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.mesh.name = 'tf-fields';
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
    this.mesh.raycast = () => undefined;
    const earMat = new THREE.MeshStandardMaterial({ vertexColors: false, color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    earMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform vec3 uTfPlayer;\nuniform sampler2D uTfTrample;\nuniform vec4 uTfTrBox;\nvarying vec2 vTfUv;\nvarying float vTfSeed;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vTfUv = uv;
  vTfSeed = 0.0;
  #ifdef USE_INSTANCING
  {
    vTfSeed = fract(sin(dot(vec2(instanceMatrix[3][0], instanceMatrix[3][2]), vec2(12.9898, 78.233))) * 43758.5453);
    // a trampled lane through the edge: the stalks there lie flat
    if (uTfTrBox.w > 0.5) {
      float tr = textureLod(uTfTrample, (vec2(instanceMatrix[3][0], instanceMatrix[3][2]) - uTfTrBox.xy) * uTfTrBox.z, 0.0).r;
      transformed.y *= mix(1.0, 0.06, smoothstep(0.35, 0.7, tr));
    }
    // sway: the top of the stalks follows the wind, a little out of phase per card
    vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float ph = uTfTime * (1.6 + 2.0 * uTfStr) + dot(ip.xz, vec2(0.21, 0.17));
    float bend = uv.y * uv.y * (0.06 + 0.12 * uTfStr) * (0.7 + 0.3 * sin(ph));
    vec2 w = normalize(uTfWind + vec2(1e-4));
    // instanceMatrix is applied after: push in the card's local frame by the wind seen in that frame
    mat3 r = mat3(instanceMatrix);
    vec3 lw = transpose(r) * vec3(w.x, 0.0, w.y);
    transformed += lw * bend / max(length(r[0]), 1e-3);
    // wading in: the stalks within reach of the player bend away from them
    vec2 away = ip.xz + (r * vec3(transformed.x, 0.0, 0.0)).xz - uTfPlayer.xz;
    float dp = length(away);
    float push = (1.0 - smoothstep(0.35, 1.5, dp)) * step(abs(ip.y - uTfPlayer.y), 2.5) * uv.y * uv.y * 0.55;
    vec3 la = transpose(r) * vec3(away.x, -0.35 * dp, away.y) / max(dp, 1e-3);
    transformed += la * push / max(length(r[0]), 1e-3);
  }
  #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vTfUv;\nvarying float vTfSeed;\nuniform float uTfFlowers;\nfloat tfEarHash(float x) { return fract(sin(x * 91.7) * 43758.5453); }')
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    // eight stalks per card, each with its own height; ears (thicker, paler) on the top fifth
    float x = vTfUv.x * 11.0;
    float id = floor(x);
    if (tfEarHash(id + 7.7) < 0.22) discard; // gaps: not a fence
    float top = 0.62 + 0.38 * tfEarHash(id + 3.1);
    if (vTfUv.y > top) discard;
    float lean = (tfEarHash(id) - 0.5) * 0.9 * vTfUv.y;
    float d = abs(fract(x) - 0.5 - lean);
    // field weeds: a poppy (red) or cornflower (blue) bloom on a thin stalk instead of an ear
    float fl = tfEarHash(id * 1.37 + 13.3 + vTfSeed * 311.0);
    if (uTfFlowers > 0.5 && fl < ${FLOWER_SHARE.toFixed(3)}) {
      float ftop = top * 0.92;
      if (vTfUv.y > ftop) discard;
      bool head = vTfUv.y > ftop - 0.05;
      if (d > (head ? 0.42 : 0.05)) discard;
      diffuseColor.rgb = head ? (tfEarHash(id + 21.0) < 0.65 ? vec3(0.62, 0.035, 0.02) : vec3(0.07, 0.13, 0.6)) : vec3(0.09, 0.17, 0.04) * mix(0.6, 1.0, vTfUv.y);
    } else {
      bool ear = vTfUv.y > top - 0.2;
      if (d > (ear ? 0.2 : 0.07)) discard;
      diffuseColor.rgb *= ear ? 1.15 : mix(0.45, 0.95, vTfUv.y);
    }
  }`);
    };
    earMat.customProgramCacheKey = () => 'tf-fields-ears';
    this.ears = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 1).translate(0, 0.5, 0), earMat, 1);
    this.ears.count = 0;
    this.ears.name = 'tf-fields-ears';
    this.ears.visible = false;
    this.ears.castShadow = false;
    this.ears.receiveShadow = true;
    this.ears.raycast = () => undefined;
    const stookMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    stookMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aStraw;\nvarying float vTfStraw;\nvarying float vTfY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTfStraw = aStraw;\nvTfY = position.y;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTfStraw;\nvarying float vTfY;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  if (vTfStraw > -0.5) {
    // stalks along the sheaf, dark gaps between them, fading where a pixel spans several
    float fw = fwidth(vTfStraw);
    float st = 0.5 + 0.5 * cos(vTfStraw * 6.2832 + sin(vTfY * 9.0 + vTfStraw) * 0.6);
    diffuseColor.rgb *= mix(1.0, 0.7 + 0.45 * st, clamp(1.0 - fw / 0.5, 0.0, 1.0));
  }`);
    };
    stookMat.customProgramCacheKey = () => 'tf-fields-stooks';
    this.stooks = new THREE.InstancedMesh(stookGeometry(), stookMat, 1);
    this.stooks.count = 0;
    this.stooks.name = 'tf-fields-stooks';
    this.stooks.visible = false;
    this.stooks.castShadow = false;
    this.stooks.receiveShadow = true;
    this.stooks.raycast = () => undefined;
    if (this.on) {
      scene.add(this.mesh, this.ears, this.stooks);
      (window as unknown as { __tfFields?: unknown }).__tfFields = this.info;
      (window as unknown as { __tfFieldsTrample?: unknown }).__tfFieldsTrample = (x0: number, z0: number, x1: number, z1: number) => this.trampleLine(x0, z0, x1, z1);
    }
  }

  update(game: Game): void {
    if (!this.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      this.info.fields = [];
      if (st.mapId === MAP_ID && st.worldV === 2) {
        const c = createHeightContext(st.seed, st.mapId, 2);
        const w = c.world2;
        if (w) {
          const env: FieldEnv = {
            heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), regionAt: (x, z) => w.regionAt(x, z),
            water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry', villages: w.villages, poi: w.poi,
          };
          this.info.fields = fieldLayout(env, st.seed, millSite(env));
        }
      }
      this.mesh.geometry.dispose();
      this.mesh.geometry = this.info.fields.length ? fieldsGeometry(this.info.fields, (x, z) => game.heightAt(x, z)) : new THREE.BufferGeometry();
      this.buildEars(earCards(this.info.fields, (x, z) => game.heightAt(x, z)));
      this.buildStooks(stookSpots(this.info.fields, st.seed), (x, z) => game.heightAt(x, z));
      this.buildMask();
    }
    this.trample(game);
    this.u.uTfGust.value = this.info.gust;
    this.u.uTfFlowers.value = this.info.flowers ? 1 : 0;
    const pp = st.player?.position;
    if (pp && this.info.part) this.u.uTfPlayer.value.set(pp.x, pp.y ?? game.heightAt(pp.x, pp.z), pp.z);
    else this.u.uTfPlayer.value.set(0, -1e4, 0);
    this.mesh.visible = this.info.fields.length > 0 && !this.info.hidden;
    this.ears.visible = this.mesh.visible && this.ears.count > 0;
    this.stooks.visible = this.mesh.visible && this.info.stooks > 0 && this.info.showStooks;
  }

  private buildMask(): void {
    const old = this.u.uTfTrample.value;
    this.mask = this.info.fields.some((f) => CROP_H[f.crop] >= 0.3) ? new TrampleMask(this.info.fields) : null;
    const m = this.mask;
    if (m) {
      const t = new THREE.DataTexture(m.data, m.n, m.n, THREE.RedFormat, THREE.UnsignedByteType);
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
      this.u.uTfTrample.value = t;
      this.u.uTfTrBox.value.set(m.x0, m.z0, 1 / m.size, 0);
    } else {
      this.u.uTfTrample.value = blankMask();
      this.u.uTfTrBox.value.set(0, 0, 1, 0);
    }
    if (old !== this.u.uTfTrample.value && old !== BLANK) old.dispose();
    this.dirty = false;
  }

  /** Stamp the hero and the family's fresh prints into the mask, let the crop recover, upload ≤4×/s while it changes. */
  private trample(game: Game): void {
    const m = this.mask;
    const now = performance.now() / 1000;
    const dt = this.last ? Math.min(1, now - this.last) : 0;
    this.last = now;
    if (!m) return;
    this.trT += dt; this.upT += dt; this.recT += dt;
    if (this.trT >= 0.15 && this.info.trample) {
      this.trT = 0;
      const pp = game.state.player?.position;
      if (pp && cropAt(this.info.fields, pp.x, pp.z) && m.stamp(pp.x, pp.z)) this.dirty = true;
      for (const d of trail.dots) if (d.a > 0.5 && cropAt(this.info.fields, d.x, d.z) && m.stamp(d.x, d.z)) this.dirty = true;
    }
    if (this.recT >= 1) {
      if (m.recover(this.recT)) this.dirty = true;
      this.recT = 0;
    }
    this.info.trampled = m.trampled;
    this.u.uTfTrBox.value.w = m.trampled && this.info.trample ? 1 : 0;
    if (this.dirty && this.upT >= 0.25) {
      this.upT = 0;
      this.dirty = false;
      this.u.uTfTrample.value.needsUpdate = true;
    }
  }

  /** For specs: walk a straight lane from (x0, z0) to (x1, z1) through the crops at once. */
  trampleLine(x0: number, z0: number, x1: number, z1: number): void {
    const m = this.mask;
    if (!m) return;
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      if (cropAt(this.info.fields, x, z)) m.stamp(x, z);
    }
    this.dirty = true;
    this.upT = 1;
  }

  private buildStooks(spots: Stook[], heightAt: (x: number, z: number) => number): void {
    const old = this.stooks;
    const mesh = new THREE.InstancedMesh(old.geometry, old.material, Math.max(1, spots.length));
    mesh.name = old.name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    spots.forEach((k, i) => {
      // sit on the lowest of its feet so none hangs in the air on a slope
      const ax = Math.sin(k.yaw), az = Math.cos(k.yaw);
      let y = heightAt(k.x, k.z);
      for (const [du, dv] of [[0.6, 0.4], [-0.6, 0.4], [0.6, -0.4], [-0.6, -0.4]] as const) y = Math.min(y, heightAt(k.x + az * du + ax * dv, k.z - ax * du + az * dv));
      q.setFromEuler(e.set(k.lean, k.yaw, k.lean * 0.5, 'YXZ'));
      m.compose(v.set(k.x, y - 0.02, k.z), q, sc.set(k.s, k.s, k.s));
      mesh.setMatrixAt(i, m);
      const t = 0.9 + 0.2 * hash01(i, 7, 3);
      mesh.setColorAt(i, c.setRGB(t, t * (0.97 + 0.06 * hash01(i, 9)), t * 0.95));
    });
    mesh.count = spots.length;
    mesh.computeBoundingSphere();
    old.parent?.add(mesh);
    old.removeFromParent();
    old.dispose();
    (this as { stooks: THREE.InstancedMesh }).stooks = mesh;
    this.info.stooks = spots.length;
  }

  private buildEars(cards: EarCard[]): void {
    const old = this.ears;
    const mesh = new THREE.InstancedMesh(old.geometry, old.material, Math.max(1, cards.length));
    mesh.name = old.name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    cards.forEach((e, i) => {
      q.setFromAxisAngle(up, e.yaw);
      m.compose(v.set(e.x, e.y, e.z), q, sc.set(1, e.h, 1));
      mesh.setMatrixAt(i, m);
      const k = 0.95 + 0.25 * e.tint;
      c.setRGB(e.col[0] * k, e.col[1] * k, e.col[2] * k);
      mesh.setColorAt(i, c);
    });
    mesh.count = cards.length;
    mesh.computeBoundingSphere();
    old.parent?.add(mesh);
    old.removeFromParent();
    old.dispose();
    (this as { ears: THREE.InstancedMesh }).ears = mesh;
    this.info.ears = cards.length;
  }
}
