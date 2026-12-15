/**
 * GFX-BURNS (LIVEOPS; placement in burns-model.ts / burns-env.ts, art in burns-art.ts): old fire scars in the v2
 * Moontrail woods. B1: each burn is a ragged patch of charred ground (black char with grey ash, browning toward the
 * edge) in an opening of the wood, with black fire-killed snags still standing, pink drifts of fireweed and young
 * birches coming back. A cell grid round the camera within BURN.reach[quality] (cells cached, cleared when the standing
 * trees change, refilled on MOVE_M moves) into 4 draws: the draped char ground, the snags, the fireweed and the saplings
 * (both swaying in the world wind). B2: fire-felled logs lying near one way and black burnt-out stumps (2 draws).
 * None on Low or battery saver; ?burns=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { BURN, EDGE_N, burnsOn, cellBurn, edgeAt, type Burn, type BurnEnv } from './burns-model.ts';
import { burnEnv } from './burns-env.ts';
import { LOG_L, SNAG_H, charLogGeometry, charSnagGeometry, fireweedGeometry, saplingGeometry, stumpGeometry } from './burns-art.ts';
import { windU } from './wind.ts';
import { fx } from './fx.ts';

const CAP_SNAG = 200;
const CAP_FW = 2400;
const CAP_SAP = 300;
const CAP_LOG = 120;
const CAP_STUMP = 160;
const MOVE_M = 10;
const CACHE = 200;
const RINGS = 10;

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The draped char ground of the burns: rings out to the ragged edge plus a fading brown margin; colour with alpha. */
export function charGeometry(list: readonly Burn[], h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const char = [0.012, 0.011, 0.01], ash = [0.09, 0.085, 0.08], scorch = [0.05, 0.03, 0.015];
  const NS = EDGE_N * 2;
  list.forEach((b, bi) => {
    const base = pos.length / 3;
    // the centre
    pos.push(b.x, h(b.x, b.z) + 0.1, b.z);
    col.push(char[0]!, char[1]!, char[2]!, 0.9);
    for (let j = 1; j <= RINGS + 1; j++) {
      for (let i = 0; i < NS; i++) {
        const a = (i / NS) * Math.PI * 2;
        const e = edgeAt(b, a);
        const t = j <= RINGS ? j / RINGS : 1.22;
        const jit = j > 1 && j <= RINGS ? 0.9 + 0.2 * rnd(bi * 977 + j * 61 + i) : 1;
        const rr = e * t * jit;
        const x = b.x + Math.sin(a) * rr, z = b.z + Math.cos(a) * rr;
        pos.push(x, h(x, z) + 0.1, z);
        // char with grey ash patches inside; scorched brown at the edge, then nothing
        const n = 0.5 + 0.25 * Math.sin(x * 0.45 + bi) * Math.cos(z * 0.38 - bi) + 0.25 * Math.sin(x * 0.13 - z * 0.17 + bi * 3);
        const ashy = j < RINGS ? Math.max(0, Math.min(1, (n - 0.62) * 4)) * 0.75 : 0;
        const edge = Math.max(0, (t - 0.65) / 0.35);
        const c = [0, 1, 2].map((k) => (char[k]! + (ash[k]! - char[k]!) * ashy) * (1 - edge) + scorch[k]! * edge);
        const k = 0.9 + 0.2 * n;
        // older burns are greening over: less opaque char
        const al = j > RINGS ? 0 : (0.92 - 0.3 * b.age) * (j === RINGS ? 0.55 : 1);
        col.push(c[0]! * k, c[1]! * k, c[2]! * k, al);
      }
    }
    for (let i = 0; i < NS; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % NS));
    for (let j = 0; j < RINGS; j++) for (let i = 0; i < NS; i++) {
      const a = base + 1 + j * NS + i, bb = base + 1 + j * NS + ((i + 1) % NS), c = a + NS, d = bb + NS;
      idx.push(a, c, bb, bb, c, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Burns {
  /** For specs (window.__tfBurns). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0, shown: { burns: 0, snag: 0, fireweed: 0, sapling: 0, log: 0, stump: 0 },
    near: (x: number, z: number, r: number): Burn[] => this.around(x, z, r),
  };
  private readonly root = new THREE.Group();
  private readonly ground: THREE.Mesh;
  private readonly snag: THREE.InstancedMesh;
  private readonly fireweed: THREE.InstancedMesh;
  private readonly sapling: THREE.InstancedMesh;
  private readonly log: THREE.InstancedMesh;
  private readonly stump: THREE.InstancedMesh;
  private env: BurnEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private readonly cells = new Map<string, Burn | null>();
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private shownKey = '';
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = burnsOn(search);
    this.root.name = 'tf-burns';
    const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.ground = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
    this.ground.renderOrder = -1;
    this.ground.receiveShadow = true;
    this.ground.raycast = () => undefined;
    this.root.add(this.ground);
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    this.snag = new THREE.InstancedMesh(charSnagGeometry(), solid, CAP_SNAG);
    this.fireweed = new THREE.InstancedMesh(fireweedGeometry(), this.swayMat('tf-burns-fw'), CAP_FW);
    this.sapling = new THREE.InstancedMesh(saplingGeometry(), this.swayMat('tf-burns-sap'), CAP_SAP);
    this.log = new THREE.InstancedMesh(charLogGeometry(), solid, CAP_LOG);
    this.stump = new THREE.InstancedMesh(stumpGeometry(), solid, CAP_STUMP);
    for (const m of [this.snag, this.fireweed, this.sapling, this.log, this.stump]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = m !== this.fireweed;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfBurns?: unknown }).__tfBurns = this.info;
  }

  /** A plant material that leans downwind and flutters (the world wind), the root kept still. */
  private swayMat(key: string): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust, uTfSway: windU.sway });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nuniform float uTfSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    mat3 im = mat3(instanceMatrix);
    vec3 wl = transpose(im) * vec3(uTfWind.x, 0.0, uTfWind.y) / dot(im[0], im[0]);
    float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
    float lean = 0.05 * uTfStr + 0.07 * uTfGust + 0.025 * sin(uTfTime * 2.1 + ph) * (0.4 + uTfStr);
    float h = clamp(transformed.y / 0.8, 0.0, 2.0);
    transformed += wl * lean * h * h * uTfSway;
  }
  #endif`);
    };
    m.customProgramCacheKey = () => key;
    return m;
  }

  private around(x: number, z: number, r: number): Burn[] {
    if (!this.env || !this.trees) return [];
    const out: Burn[] = [];
    const c = BURN.cell, n0x = Math.floor((x - r) / c), n1x = Math.floor((x + r) / c), n0z = Math.floor((z - r) / c), n1z = Math.floor((z + r) / c);
    for (let cx = n0x; cx <= n1x; cx++) for (let cz = n0z; cz <= n1z; cz++) {
      const k = `${cx},${cz}`;
      let b = this.cells.get(k);
      if (b === undefined) {
        b = cellBurn(this.env, this.seed, cx, cz, this.trees);
        if (this.cells.size >= CACHE) this.cells.delete(this.cells.keys().next().value!);
        this.cells.set(k, b);
      }
      if (b && Math.hypot(b.x - x, b.z - z) <= r) out.push(b);
    }
    return out;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      this.env = burnEnv(st);
      this.seed = st.seed;
      this.cells.clear();
      this.last.reach = -1;
    }
    this.syncTrees();
    const reach = this.env && !st.batterySaver && !this.info.hidden ? BURN.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): a burn sits only in an opening. */
  private syncTrees(): void {
    const m = this.scene.getObjectByName('tree-colliders') as THREE.InstancedMesh | undefined;
    if (!m) return;
    if (m === this.treeSrc.mesh && m.count === this.treeSrc.count) return;
    this.treeSrc = { mesh: m, count: m.count };
    const pts: { x: number; z: number }[] = [];
    const e = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) pts.push({ x: e[i * 16 + 12]!, z: e[i * 16 + 14]! });
    this.trees = new TreeIndex(pts);
    this.info.trees = pts.length;
    this.cells.clear();
    this.last.reach = -1;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const list = this.around(cam.x, cam.z, reach + BURN.rMax).sort((p, q) => Math.hypot(p.x - cam.x, p.z - cam.z) - Math.hypot(q.x - cam.x, q.z - cam.z));
    const sk = list.map((b) => `${b.x.toFixed(1)},${b.z.toFixed(1)}`).join('|');
    if (sk !== this.shownKey) {
      this.shownKey = sk;
      this.ground.geometry.dispose();
      this.ground.geometry = charGeometry(list, h);
    }
    let ns = 0, nf = 0, np = 0, nl = 0, nt = 0;
    for (const b of list) {
      for (const it of b.items) {
        const y = h(it.x, it.z);
        if (it.kind === 'snag' && ns < CAP_SNAG) {
          const w = 0.8 + 0.45 * it.tint;
          this.dummy.position.set(it.x, y - 0.1, it.z);
          this.dummy.rotation.set((it.tint - 0.5) * 0.12, it.yaw, (rnd(it.x * 3.1) - 0.5) * 0.12);
          this.dummy.scale.set(w, (it.s * (1 + 0.4 * (1 - b.age))) / SNAG_H, w);
          this.dummy.updateMatrix();
          this.snag.setMatrixAt(ns, this.dummy.matrix);
          const v = 0.85 + 0.3 * it.tint;
          this.snag.setColorAt(ns++, this.col.setRGB(v, v, v));
        } else if (it.kind === 'fireweed' && nf < CAP_FW) {
          this.dummy.position.set(it.x, y - 0.02, it.z);
          this.dummy.rotation.set(0, it.yaw, 0);
          this.dummy.scale.setScalar(it.s * (0.75 + 0.35 * b.age));
          this.dummy.updateMatrix();
          this.fireweed.setMatrixAt(nf, this.dummy.matrix);
          const v = 0.85 + 0.3 * it.tint;
          this.fireweed.setColorAt(nf++, this.col.setRGB(v, v * (0.92 + 0.1 * it.tint), v));
        } else if (it.kind === 'log' && nl < CAP_LOG) {
          // lying on the ground from end to end, sunk a little
          const dx = Math.sin(it.yaw) * it.s * 0.5, dz = Math.cos(it.yaw) * it.s * 0.5;
          this.a.set(it.x - dx, h(it.x - dx, it.z - dz), it.z - dz);
          this.b.set(it.x + dx, h(it.x + dx, it.z + dz), it.z + dz);
          this.dummy.position.set(it.x, (this.a.y + this.b.y) / 2 - 0.08, it.z);
          this.dummy.quaternion.setFromUnitVectors(this.zAxis, this.b.sub(this.a).normalize());
          const w = 0.85 + 0.3 * it.tint;
          this.dummy.scale.set(w, w, it.s / LOG_L);
          this.dummy.updateMatrix();
          this.log.setMatrixAt(nl, this.dummy.matrix);
          const v = 0.85 + 0.3 * it.tint;
          this.log.setColorAt(nl++, this.col.setRGB(v, v, v));
        } else if (it.kind === 'stump' && nt < CAP_STUMP) {
          this.dummy.position.set(it.x, y - 0.02, it.z);
          this.dummy.rotation.set(0, it.yaw, 0);
          this.dummy.scale.set(it.s, it.s * (0.8 + 0.4 * it.tint), it.s);
          this.dummy.updateMatrix();
          this.stump.setMatrixAt(nt, this.dummy.matrix);
          const v = 0.85 + 0.3 * it.tint;
          this.stump.setColorAt(nt++, this.col.setRGB(v, v, v));
        } else if (it.kind === 'sapling' && np < CAP_SAP) {
          this.dummy.position.set(it.x, y - 0.03, it.z);
          this.dummy.rotation.set(0, it.yaw, 0);
          this.dummy.scale.setScalar(it.s);
          this.dummy.updateMatrix();
          this.sapling.setMatrixAt(np, this.dummy.matrix);
          const v = 0.9 + 0.2 * it.tint;
          this.sapling.setColorAt(np++, this.col.setRGB(v, v, v));
        }
      }
    }
    this.snag.count = ns;
    this.fireweed.count = nf;
    this.sapling.count = np;
    this.log.count = nl;
    this.stump.count = nt;
    for (const m of [this.snag, this.fireweed, this.sapling, this.log, this.stump]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { burns: list.length, snag: ns, fireweed: nf, sapling: np, log: nl, stump: nt };
  }
}
