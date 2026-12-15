/**
 * GFX-STEPPE (LIVEOPS; placement in steppe-model.ts / steppe-env.ts, art in steppe-art.ts): the dry plain of v2
 * Moontrail worlds. S1: feather-grass stands — clumps of arched stems with silvery plumes — on the open flat lowland
 * «wild» ground, from a deterministic cell grid round the camera within STEPPE.reach[quality] m (refilled when the camera
 * has moved a few metres; the last STEPPE.edge m shrink away so the rim never pops). The world wind bends every plume
 * downwind, and waves (steppe-model waveAt) roll across the stands: each crest presses the plumes further down and turns
 * their silver to the light. Full clumps within STEPPE.near m, light 6-stem ones beyond: 2 draws. S2: silvery wormwood in
 * the gaps of the stands, ground-squirrel colonies (mounds of fresh spoil, each with its burrow) and islands of thorn
 * scrub (dark crowns speckled with haws), on a coarser grid: 3 more draws. Off on Low graphics and battery saver. ?steppe=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { EXTRA_KINDS, STEPPE, WAVE, cellClumps, cellExtras, cellsAround, extraCellsAround, steppeOn, type Clump, type Extra, type ExtraKind, type SteppeEnv } from './steppe-model.ts';
import { steppeEnv } from './steppe-env.ts';
import { bushGeometry, clumpGeometry, clumpTint, extraTint, moundGeometry, wormwoodGeometry } from './steppe-art.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';

/** Clumps at most, near (full) and far (4 stems). */
const CAP_NEAR = 1400;
const CAP_FAR = 4200;
/** S2: instances per kind at most. */
const CAP_EXTRA: Record<ExtraKind, number> = { wormwood: 900, mound: 300, bush: 400 };
const MOVE_M = 6;
const CACHE_MAX = 4000;

export class Steppe {
  /** For specs (window.__tfSteppe). */
  readonly info = {
    on: true, reach: 0, clumps: 0, hidden: false, refills: 0,
    /** S2: drawn counts per kind. */
    extras: {} as Partial<Record<ExtraKind, number>>,
    /** For specs: the S2 things of the coarse cells within `r` m of (x, z). */
    near: (x: number, z: number, r: number): Extra[] => {
      if (!this.env) return [];
      return extraCellsAround(x, z, r).flatMap(([cx, cz]) => this.extraItems(cx, cz, this.seed)).filter((e) => Math.hypot(e.x - x, e.z - z) <= r);
    },
    /** For specs: the thickest steppe stand within `r` m of (x, z), on a 6 m grid (null if none). */
    find: (x: number, z: number, r: number): { x: number; z: number; n: number } | null => {
      if (!this.env) return null;
      let best: { x: number; z: number; n: number } | null = null;
      for (let gx = x - r; gx <= x + r; gx += 6) for (let gz = z - r; gz <= z + r; gz += 6) {
        const cx = Math.floor(gx / STEPPE.cell), cz = Math.floor(gz / STEPPE.cell);
        let n = 0;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += this.items(cx + i, cz + j, this.seed).length;
        if (!best || n > best.n) best = { x: (cx + 0.5) * STEPPE.cell, z: (cz + 0.5) * STEPPE.cell, n };
      }
      return best;
    },
  };
  private readonly root = new THREE.Group();
  private near: THREE.InstancedMesh | null = null;
  private far: THREE.InstancedMesh | null = null;
  private readonly cells = new Map<string, Clump[]>();
  private readonly extraCells = new Map<string, Extra[]>();
  private readonly extraMeshes = new Map<ExtraKind, THREE.InstancedMesh>();
  private env: SteppeEnv | null = null;
  private seed = 0;
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = steppeOn(search);
    this.root.name = 'tf-steppe';
    if (!this.info.on) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust, uTfSway: windU.sway });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uTfTime;
uniform vec2 uTfWind;
uniform float uTfStr;
uniform float uTfGust;
uniform float uTfSway;
varying float vTfSheen;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vTfSheen = 0.0;
  #ifdef USE_INSTANCING
  {
    // the wave at this clump (steppe-model waveAt), the lean (plumeLean), in the instance's frame
    vec2 p = instanceMatrix[3].xz;
    vec2 d = normalize(uTfWind + vec2(1e-4, 0.0));
    float along = dot(p, d), across = -p.x * d.y + p.y * d.x;
    float ph = along * ${WAVE.k.toFixed(4)} - uTfTime * ${WAVE.k.toFixed(4)} * (${WAVE.speed.toFixed(3)} + ${WAVE.speedPerStr.toFixed(3)} * uTfStr) + ${WAVE.crossAmp.toFixed(3)} * sin(across * ${WAVE.crossK.toFixed(4)});
    float s = 0.5 + 0.5 * sin(ph);
    float wave = s * s * s * uTfSway;
    float lean = (0.08 + 0.22 * uTfStr + 0.18 * uTfGust + wave * (0.18 + 0.4 * uTfStr)) * uTfSway;
    lean += 0.025 * sin(uTfTime * 3.1 + p.x * 0.7 + p.y * 0.4) * uTfSway;
    mat3 im = mat3(instanceMatrix);
    float sc2 = dot(im[0], im[0]);
    vec3 wl = transpose(im) * vec3(d.x, 0.0, d.y) / sc2;
    float h = clamp(transformed.y / 0.9, 0.0, 1.2);
    transformed += wl * lean * h * h;
    transformed.y -= lean * lean * h * h * 0.45;
    vTfSheen = wave * smoothstep(0.45, 0.7, h);
  }
  #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTfSheen;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(0.04, 0.04, 0.035), vTfSheen);');
    };
    mat.customProgramCacheKey = () => 'tf-steppe';
    const mk = (geo: THREE.BufferGeometry, cap: number, name: string) => {
      const m = new THREE.InstancedMesh(geo, mat, cap);
      m.name = name;
      m.count = 0;
      m.frustumCulled = false; // the instances spread round the camera
      m.castShadow = false;
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      this.root.add(m);
      return m;
    };
    this.near = mk(clumpGeometry(), CAP_NEAR, 'tf-steppe-grass');
    this.far = mk(clumpGeometry(6, 3, 0), CAP_FAR, 'tf-steppe-grass-far');
    // S2: wormwood, ground-squirrel mounds, thorn scrub (3 draws)
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
    const geo: Record<ExtraKind, () => THREE.BufferGeometry> = { wormwood: wormwoodGeometry, mound: moundGeometry, bush: bushGeometry };
    for (const kind of EXTRA_KINDS) {
      const m = new THREE.InstancedMesh(geo[kind](), kind === 'wormwood' ? mat : solid, CAP_EXTRA[kind]);
      m.name = `tf-steppe-${kind}`;
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = kind === 'bush';
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP_EXTRA[kind] * 3).fill(1), 3);
      this.extraMeshes.set(kind, m);
      this.root.add(m);
    }
    scene.add(this.root);
    (window as unknown as { __tfSteppe?: unknown }).__tfSteppe = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${(st.builds ?? []).length}`;
    if (key !== this.key) {
      this.key = key;
      this.env = steppeEnv(st);
      this.seed = st.seed;
      this.cells.clear();
      this.extraCells.clear();
      this.last.reach = -1;
    }
    const reach = this.env && !st.batterySaver && !this.info.hidden ? STEPPE.reach[st.quality] ?? 0 : 0;
    this.root.visible = reach > 0;
    this.info.reach = reach;
    if (!reach || !this.env) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  private items(cx: number, cz: number, seed: number): Clump[] {
    const k = `${cx},${cz}`;
    let it = this.cells.get(k);
    if (!it) {
      if (this.cells.size > CACHE_MAX) this.cells.clear();
      it = cellClumps(this.env!, seed, cx, cz);
      this.cells.set(k, it);
    }
    return it;
  }

  private extraItems(cx: number, cz: number, seed: number): Extra[] {
    const k = `${cx},${cz}`;
    let it = this.extraCells.get(k);
    if (!it) {
      if (this.extraCells.size > CACHE_MAX) this.extraCells.clear();
      it = cellExtras(this.env!, seed, cx, cz);
      this.extraCells.set(k, it);
    }
    return it;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    this.info.refills++;
    const c = STEPPE.cell;
    const cells = cellsAround(cam.x, cam.z, reach).sort((a, b) =>
      Math.hypot((a[0] + 0.5) * c - cam.x, (a[1] + 0.5) * c - cam.z) - Math.hypot((b[0] + 0.5) * c - cam.x, (b[1] + 0.5) * c - cam.z));
    const count = [0, 0];
    const meshes = [this.near!, this.far!], caps = [CAP_NEAR, CAP_FAR];
    for (const [cx, cz] of cells) {
      for (const it of this.items(cx, cz, game.state.seed)) {
        const dist = Math.hypot(it.x - cam.x, it.z - cam.z);
        if (dist > reach) continue;
        const L = dist < STEPPE.near ? 0 : 1;
        if (count[L]! >= caps[L]!) continue;
        // the outer rim shrinks away, so the edge of the drawn disc never pops
        const rim = Math.min(1, (reach - dist) / STEPPE.edge);
        this.dummy.position.set(it.x, game.heightAt(it.x, it.z) - 0.02, it.z);
        this.dummy.rotation.set(0, it.yaw, 0);
        this.dummy.scale.setScalar(it.s * (0.25 + 0.75 * rim));
        this.dummy.updateMatrix();
        meshes[L]!.setMatrixAt(count[L]!, this.dummy.matrix);
        meshes[L]!.setColorAt(count[L]!, clumpTint(it.tint, this.col));
        count[L]!++;
      }
    }
    for (let L = 0; L < 2; L++) {
      const m = meshes[L]!;
      m.count = count[L]!;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    const n = count[0]! + count[1]!;
    // S2
    const ec: Partial<Record<ExtraKind, number>> = {};
    for (const [cx, cz] of extraCellsAround(cam.x, cam.z, reach)) {
      for (const it of this.extraItems(cx, cz, game.state.seed)) {
        const dist = Math.hypot(it.x - cam.x, it.z - cam.z);
        if (dist > reach) continue;
        const i = ec[it.kind] ?? 0;
        if (i >= CAP_EXTRA[it.kind]) continue;
        const rim = Math.min(1, (reach - dist) / STEPPE.edge);
        this.dummy.position.set(it.x, game.heightAt(it.x, it.z) - (it.kind === 'mound' ? 0.04 : 0.02), it.z);
        this.dummy.rotation.set(0, it.yaw, 0);
        this.dummy.scale.setScalar(it.s * (0.25 + 0.75 * rim));
        this.dummy.updateMatrix();
        const m = this.extraMeshes.get(it.kind)!;
        m.setMatrixAt(i, this.dummy.matrix);
        m.setColorAt(i, extraTint(it.kind, it.tint, this.col));
        ec[it.kind] = i + 1;
      }
    }
    for (const kind of EXTRA_KINDS) {
      const m = this.extraMeshes.get(kind)!;
      m.count = ec[kind] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.extras = ec;
    this.info.clumps = n;
  }
}
