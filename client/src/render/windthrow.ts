/**
 * GFX-WINDTHROW (LIVEOPS; placement in windthrow-model.ts, ground rules in windthrow-env.ts, art in windthrow-art.ts):
 * fallen giants in the dense v2 woods. W1: wind-thrown trees, the trunk lying downwind from its base raised on the
 * torn-up root plate to its tip on the ground, moss along its top (more on old ones, grey weathered bark), the plate
 * on end with its roots in the air, the dark pit behind it. A cell grid round the camera within WINDTHROW.reach[quality],
 * cells cached, refilled on MOVE_M moves. W2: snapped trees (a jagged snag standing over its broken top) and old
 * logs half sunk into the moss, green all over (the trunk draw again). 4 instanced draws. None on Low or battery saver; ?windthrow=0 off.
 */
import * as THREE from 'three';
import type { Game, GameState } from '@shared/types.ts';
import { SNAG_BACK, TreeIndex, WINDTHROW, amongTrees, cellFallen, fallCellsAround, trunkEnds, windthrowOn, type Fallen, type WindEnv } from './windthrow-model.ts';
import { windEnv } from './windthrow-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { inKeepout, v1Keepout } from './v1-keepout.ts';
import { pitGeometry, plateGeometry, snagGeometry, trunkGeometry } from './windthrow-art.ts';

const CAP = 160;
const MOVE_M = 8;
const CACHE = 400;

export class Windthrow {
  /** For specs (window.__tfWindthrow). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0, shown: { trunk: 0, plate: 0, pit: 0, snag: 0, log: 0 },
    near: (x: number, z: number, r: number): Fallen[] => this.around(x, z, r),
  };
  private readonly root = new THREE.Group();
  private readonly trunk: THREE.InstancedMesh;
  private readonly plate: THREE.InstancedMesh;
  private readonly pit: THREE.InstancedMesh;
  private readonly snag: THREE.InstancedMesh;
  private env: WindEnv | null = null;
  private trees: TreeIndex | null = null;
  /** F3: the v1 world's state while the layer runs on v1 (its fallen keep off the other LIVEOPS sites and the ponds) */
  private v1: GameState | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private readonly cells = new Map<string, Fallen[]>();
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = windthrowOn(search);
    this.root.name = 'tf-windthrow';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    this.trunk = new THREE.InstancedMesh(trunkGeometry(), solid, CAP);
    this.plate = new THREE.InstancedMesh(plateGeometry(), solid, CAP);
    const pitMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    this.pit = new THREE.InstancedMesh(pitGeometry(), pitMat, CAP);
    this.pit.renderOrder = -1;
    this.snag = new THREE.InstancedMesh(snagGeometry(), solid, CAP);
    for (const m of [this.trunk, this.plate, this.pit, this.snag]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = m !== this.pit;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfWindthrow?: unknown }).__tfWindthrow = this.info;
  }

  private around(x: number, z: number, r: number): Fallen[] {
    if (!this.env || !this.trees) return [];
    const out: Fallen[] = [];
    for (const [cx, cz] of fallCellsAround(x, z, r)) {
      const k = `${cx},${cz}`;
      let c = this.cells.get(k);
      if (!c) {
        const trees = this.trees;
        const keep = this.v1 && trees ? v1Keepout(this.v1, trees) : [];
        c = trees ? cellFallen(this.env, this.seed, cx, cz).filter((f) => amongTrees(f, trees) && !(keep.length && touchesKeepout(f, keep))) : [];
        if (this.cells.size >= CACHE) this.cells.delete(this.cells.keys().next().value!);
        this.cells.set(k, c);
      }
      for (const f of c) if (Math.hypot(f.x - x, f.z - z) <= r) out.push(f);
    }
    return out;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.worldV === 2 ? 0 : st.builds?.length ?? 0}`;
    if (key !== this.key) {
      this.key = key;
      const v2 = windEnv(st);
      this.env = v2 ?? v1WoodEnv(st); // GFX-FAMILY-LAND F3: the family (v1) woods with their own heights
      this.v1 = !v2 && this.env ? st : null;
      this.seed = st.seed;
      this.cells.clear();
      this.last.reach = -1;
    }
    this.syncTrees();
    const reach = this.env && !st.batterySaver && !this.info.hidden ? WINDTHROW.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's invisible tree colliders, one per tree): fallen giants lie only among them. */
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
    const list = this.around(cam.x, cam.z, reach + WINDTHROW.lenMax / 2).sort((p, q) => Math.hypot(p.x - cam.x, p.z - cam.z) - Math.hypot(q.x - cam.x, q.z - cam.z));
    let nt = 0, np = 0, nq = 0, ns = 0, nl = 0;
    for (const f of list) {
      if (nt >= CAP) break;
      const e = trunkEnds(f, h);
      this.a.set(e.bx, e.by, e.bz);
      this.b.set(e.tx, e.ty, e.tz);
      const len = this.a.distanceTo(this.b);
      // the trunk: local +z along base → tip, rolled a little so the stubs and the moss are not all the same way up
      this.dummy.position.copy(this.a);
      this.dummy.quaternion.setFromUnitVectors(this.zAxis, this.b.clone().sub(this.a).normalize());
      // an old log has rolled over: its stubs (rotted short) point into the moss
      this.dummy.rotateZ((f.tint - 0.5) * 0.8 + (f.kind === 'log' ? Math.PI : 0));
      this.dummy.scale.set(f.r, f.r, len);
      this.dummy.updateMatrix();
      this.trunk.setMatrixAt(nt, this.dummy.matrix);
      // older logs: greyer and paler bark (the moss is in the geometry); a rotting log is green with moss all over
      const v = 0.85 + 0.2 * f.tint;
      if (f.kind === 'log') this.col.setRGB(v * 0.62, v * 0.74, v * 0.48);
      else this.col.setRGB(v * (1 + 0.08 * f.age), v * (1 + 0.1 * f.age), v * (1 + 0.04 * f.age));
      this.trunk.setColorAt(nt, this.col);
      nt++;
      if (f.kind === 'log') nl++;
      if (f.kind === 'snag') {
        // the snag stands behind the broken top's base, leaning a little the way the top fell
        const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw);
        const sx = f.x - dx * SNAG_BACK, sz = f.z - dz * SNAG_BACK;
        this.dummy.position.set(sx, h(sx, sz) - 0.15, sz);
        this.dummy.rotation.set(0, f.yaw + f.tint * 6, 0);
        this.dummy.scale.set(f.r * 1.05, f.snagH, f.r * 1.05);
        this.dummy.updateMatrix();
        this.snag.setMatrixAt(ns, this.dummy.matrix);
        this.snag.setColorAt(ns, this.col.setRGB(v * 0.78, v * 0.76, v * 0.74));
        ns++;
      }
      if (f.kind !== 'thrown') continue;
      // the root plate on end at the base, facing back (its torn face away from the trunk), leaning back a little
      const g0 = h(f.x, f.z);
      const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw);
      this.dummy.position.set(f.x - dx * 0.25, g0 + f.plate * 0.55, f.z - dz * 0.25);
      this.dummy.rotation.set(0, f.yaw, 0);
      this.dummy.rotateX(-0.18 - 0.12 * f.tint);
      this.dummy.scale.set(f.plate, f.plate * 0.88, f.plate * 0.55);
      this.dummy.updateMatrix();
      this.plate.setMatrixAt(np, this.dummy.matrix);
      const pv = 0.9 + 0.2 * f.tint;
      this.plate.setColorAt(np, this.col.setRGB(pv, pv, pv));
      np++;
      // the pit, just behind the plate
      const px = f.x - dx * f.plate * 0.75, pz = f.z - dz * f.plate * 0.75;
      this.dummy.position.set(px, h(px, pz) + 0.03, pz);
      this.dummy.rotation.set(0, f.yaw, 0);
      this.dummy.scale.set(f.plate * 0.95, 1, f.plate * 0.7);
      this.dummy.updateMatrix();
      this.pit.setMatrixAt(nq, this.dummy.matrix);
      nq++;
    }
    this.trunk.count = nt;
    this.plate.count = np;
    this.pit.count = nq;
    this.snag.count = ns;
    for (const m of [this.trunk, this.plate, this.pit, this.snag]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { trunk: nt, plate: np, pit: nq, snag: ns, log: nl };
  }
}

/** F3: does a fallen tree (its base with the root plate and pit, its middle or its tip) touch a keep-out circle? */
function touchesKeepout(f: Fallen, keep: readonly { x: number; z: number; r: number }[]): boolean {
  const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw);
  for (const s of [-0.15, 0, 0.35, 0.7, 1]) {
    const t = s * f.len;
    if (inKeepout(keep, f.x + dx * t, f.z + dz * t, s <= 0 ? f.plate : 1)) return true;
  }
  return false;
}
