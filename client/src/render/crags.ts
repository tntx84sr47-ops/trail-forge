/**
 * GFX-CRAGS (LIVEOPS; placement in crags-model.ts / crags-env.ts, art in crags-art.ts): bare rock breaking out of the
 * steep v2 Moontrail slopes (the Ridge above all) — outcrops of a few layered slabs half-sunk into the hill, leaning
 * with one bedding plane, lichen on their tops; the snowline shader whitens the high ones by itself. C2: below each, a
 * scree fan — loose stones (bigger ones rolled farther) on a soft-edged gravel apron laid on the slope (+2 draws). C3:
 * erratics — lone lichen-grown boulders (now and then a boulder field) on the gentle Ridge foothills, in the same meshes. Two InstancedMeshes
 * (a ledge and a knuckle variant), filled from a deterministic cell grid round the camera within CRAGS.reach[quality] m
 * and refilled when the camera has moved a few metres; cells are computed once and cached. They cast shadows (a crag
 * without its shadow floats). Off on Low graphics and battery saver. ?crags=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { CRAGS, cellCrags, cellErratics, cellsAround, cragsOn, type CragEnv, type Outcrop } from './crags-model.ts';
import { cragEnv } from './crags-env.ts';
import { apronGeometry, rockGeometry, rockTint } from './crags-art.ts';

/** Slabs per variant at most. */
const CAP = 900;
/** C2: scree stones and aprons at most. */
const CAP_STONE = 3000;
const CAP_APRON = 400;
const MOVE_M = 8;
const CACHE_MAX = 3000;

export class Crags {
  /** For specs (window.__tfCrags). */
  readonly info = {
    on: true, reach: 0, hidden: false, crags: 0, erratics: 0, slabs: 0, stones: 0, aprons: 0, refills: 0,
    /** For specs: every outcrop within `r` m of (x, z). */
    near: (x: number, z: number, r: number): Outcrop[] => {
      if (!this.env || !this.seed) return [];
      const out: Outcrop[] = [];
      for (const [cx, cz] of cellsAround(x, z, r)) for (const o of this.cell(cx, cz)) if (Math.hypot(o.x - x, o.z - z) <= r) out.push(o);
      return out;
    },
  };
  private readonly root = new THREE.Group();
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly cells = new Map<string, Outcrop[]>();
  private env: CragEnv | null = null;
  private seed = 0;
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly flat = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private stones: THREE.InstancedMesh | null = null;
  private aprons: THREE.InstancedMesh | null = null;
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly nrm = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly qy = new THREE.Quaternion();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = cragsOn(search);
    this.root.name = 'tf-crags';
    if (!this.info.on) return;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 });
    for (const v of [0, 1] as const) {
      const m = new THREE.InstancedMesh(rockGeometry(v), mat, CAP);
      m.name = `tf-crags-${v}`;
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
      this.meshes.push(m);
      this.root.add(m);
    }
    // C2: the loose stones (the knuckle rock, small, no shadow of their own) and the gravel apron under them
    const st = new THREE.InstancedMesh(rockGeometry(1), mat, CAP_STONE);
    const apMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const ap = new THREE.InstancedMesh(apronGeometry(), apMat, CAP_APRON);
    for (const m of [st, ap]) {
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = true;
      m.raycast = () => undefined;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((m === st ? CAP_STONE : CAP_APRON) * 3).fill(1), 3);
      this.root.add(m);
    }
    st.name = 'tf-crags-scree';
    ap.name = 'tf-crags-apron';
    ap.renderOrder = -1;
    this.stones = st;
    this.aprons = ap;
    this.dummy.rotation.order = 'YXZ';
    scene.add(this.root);
    (window as unknown as { __tfCrags?: unknown }).__tfCrags = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${(st.builds ?? []).length}`;
    if (key !== this.key) {
      this.key = key;
      this.env = cragEnv(st);
      this.seed = st.seed;
      this.cells.clear();
      this.last.reach = -1;
    }
    const reach = this.env && !st.batterySaver && !this.info.hidden ? CRAGS.reach[st.quality] ?? 0 : 0;
    this.root.visible = reach > 0;
    this.info.reach = reach;
    if (!reach || !this.env) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(cam, reach);
  }

  private cell(cx: number, cz: number): Outcrop[] {
    const k = `${cx},${cz}`;
    let it = this.cells.get(k);
    if (!it) {
      if (this.cells.size > CACHE_MAX) this.cells.clear();
      it = [...cellCrags(this.env!, this.seed, cx, cz), ...cellErratics(this.env!, this.seed, cx, cz)];
      this.cells.set(k, it);
    }
    return it;
  }

  private refill(cam: THREE.Vector3, reach: number): void {
    this.info.refills++;
    const n = [0, 0];
    let crags = 0, erratics = 0, ns = 0, na = 0;
    const stones = this.stones!, aprons = this.aprons!;
    const h = (x: number, z: number) => this.env!.height(x, z);
    for (const [cx, cz] of cellsAround(cam.x, cam.z, reach)) {
      for (const o of this.cell(cx, cz)) {
        if (Math.hypot(o.x - cam.x, o.z - cam.z) > reach) continue;
        if (o.scree.length || o.apron || o.slope >= CRAGS.slopeMin) crags++; else erratics++;
        for (const s of o.slabs) {
          const v = s.tint < 0.55 ? 0 : 1;
          if (n[v]! >= CAP) continue;
          this.dummy.position.set(s.x, s.y, s.z);
          this.dummy.rotation.set(s.dip, s.yaw, 0);
          this.dummy.scale.set(s.sx, s.sy, s.sz);
          this.dummy.updateMatrix();
          this.meshes[v]!.setMatrixAt(n[v]!, this.dummy.matrix);
          this.meshes[v]!.setColorAt(n[v]!, rockTint(s.tint, this.col));
          n[v]!++;
        }
        for (const s of o.scree) {
          if (ns >= CAP_STONE) break;
          this.dummy.position.set(s.x, s.y, s.z);
          this.dummy.rotation.set(0, s.yaw, 0);
          this.dummy.scale.set(s.s, s.s * 0.7, s.s * 0.85);
          this.dummy.updateMatrix();
          stones.setMatrixAt(ns, this.dummy.matrix);
          stones.setColorAt(ns++, rockTint(s.tint, this.col).multiplyScalar(0.82));
        }
        const a = o.apron;
        if (a && na < CAP_APRON) {
          // laid on the slope plane at its centre
          this.nrm.set(h(a.x - 1, a.z) - h(a.x + 1, a.z), 2, h(a.x, a.z - 1) - h(a.x, a.z + 1)).normalize();
          this.qy.setFromAxisAngle(this.up, a.yaw);
          this.q.setFromUnitVectors(this.up, this.nrm).multiply(this.qy);
          const tmp = this.flat;
          tmp.position.set(a.x, h(a.x, a.z) + 0.06, a.z);
          tmp.quaternion.copy(this.q);
          tmp.scale.set(a.wide / 2, 1, a.len / 2);
          tmp.updateMatrix();
          aprons.setMatrixAt(na, tmp.matrix);
          aprons.setColorAt(na++, rockTint(o.slabs[0]!.tint, this.col));
        }
      }
    }
    this.meshes.forEach((m, v) => {
      m.count = n[v]!;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    for (const [m, c] of [[stones, ns], [aprons, na]] as const) {
      m.count = c;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.stones = ns;
    this.info.aprons = na;
    this.info.crags = crags;
    this.info.erratics = erratics;
    this.info.slabs = n[0]! + n[1]!;
  }
}
