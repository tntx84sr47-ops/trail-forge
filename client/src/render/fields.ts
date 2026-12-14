/**
 * GFX-FIELDS (LIVEOPS, placement in fields-model.ts): the patchwork of crop fields round the Meadow village on Moontrail v2
 * worlds. Every field is a grid draped on the ground at its crop height (2 m cells) with a skirt of stalks round its edge,
 * all merged into one mesh: 1 draw. A per-material onBeforeCompile on its MeshStandardMaterial adds drill rows (fading with
 * distance, no moiré) and the wind running across the tall crops as brighter gust bands (fx.time + windU). Lit, fogged and
 * shadowed like the ground. Walk-through (crops are soft), nothing saved. ?fields=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { millSite } from './windmill-model.ts';
import { CROP_COL, CROP_H, fieldLayout, fieldPoint, fieldsOn, hash01, MAP_ID, type Field, type FieldEnv } from './fields-model.ts';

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

export class Fields {
  /** For specs (window.__tfFields). */
  readonly info = { fields: [] as Field[], hidden: false, gust: 1, ears: 0 };
  readonly mesh: THREE.Mesh;
  readonly ears: THREE.InstancedMesh;
  private on: boolean;
  private key = '';
  private u = { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: { value: 1 } };

  constructor(scene: THREE.Scene, search: string) {
    this.on = fieldsOn(search);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aWave;\nattribute float aRow;\nattribute float aEdge;\nvarying float vTfWave;\nvarying float vTfRow;\nvarying float vTfEdge;\nvarying vec3 vTfWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTfWave = aWave;\nvTfRow = aRow;\nvTfEdge = aEdge;\nvTfWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nfloat tfFieldHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat tfFieldNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(tfFieldHash(i), tfFieldHash(i + vec2(1.0, 0.0)), u.x), mix(tfFieldHash(i + vec2(0.0, 1.0)), tfFieldHash(i + vec2(1.0, 1.0)), u.x), u.y); }\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nvarying float vTfWave;\nvarying float vTfRow;\nvarying float vTfEdge;\nvarying vec3 vTfWp;')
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
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nvarying vec2 vTfUv;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vTfUv = uv;
  #ifdef USE_INSTANCING
  {
    // sway: the top of the stalks follows the wind, a little out of phase per card
    vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float ph = uTfTime * (1.6 + 2.0 * uTfStr) + dot(ip.xz, vec2(0.21, 0.17));
    float bend = uv.y * uv.y * (0.06 + 0.12 * uTfStr) * (0.7 + 0.3 * sin(ph));
    vec2 w = normalize(uTfWind + vec2(1e-4));
    // instanceMatrix is applied after: push in the card's local frame by the wind seen in that frame
    mat3 r = mat3(instanceMatrix);
    vec3 lw = transpose(r) * vec3(w.x, 0.0, w.y);
    transformed += lw * bend / max(length(r[0]), 1e-3);
  }
  #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vTfUv;\nfloat tfEarHash(float x) { return fract(sin(x * 91.7) * 43758.5453); }')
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
    bool ear = vTfUv.y > top - 0.2;
    if (d > (ear ? 0.2 : 0.07)) discard;
    diffuseColor.rgb *= ear ? 1.15 : mix(0.45, 0.95, vTfUv.y);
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
    if (this.on) {
      scene.add(this.mesh, this.ears);
      (window as unknown as { __tfFields?: unknown }).__tfFields = this.info;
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
    }
    this.u.uTfGust.value = this.info.gust;
    this.mesh.visible = this.info.fields.length > 0 && !this.info.hidden;
    this.ears.visible = this.mesh.visible && this.ears.count > 0;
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
