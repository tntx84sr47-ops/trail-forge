/**
 * GFX-RIVERWORKS (LIVEOPS; placement in riverworks-model.ts on GFX-WOODCRAFT's river env, art in riverworks-art.ts):
 * the people's work on the v2 Moontrail rivers. R1: a watermill on each river where it runs nearest a village — the
 * mill house on the bank, the undershot wheel turning with the current (in the vertex shader, the right way for the
 * flow), its axle, pier and pit walls, white water where the paddles dip. Built once per world, clear of the washing
 * places; drawn within MILL.reach[quality]: 4 draws. R2: stepping-stone fords across the narrow rivers near the
 * villages (flat-topped stones, white water breaking round them, a trodden path up each bank): 3 draws. R3: a fish
 * weir on each river's slow reach near a village (a V of wattle across the water, apex downstream, a basket trap in
 * its mouth): 2 draws. None on Low or battery saver; ?riverworks=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { partAt, washPlaces } from './woodcraft-model.ts';
import { washEnv } from './woodcraft-env.ts';
import { FORD, MILL, fords, mills, riverworksOn, weirs, type Ford, type Mill, type Weir } from './riverworks-model.ts';
import { basketTrapGeometry, foamGeometry, fordPathGeometry, wattlePanelGeometry, steppingStoneGeometry, millHouseGeometry, millWheelGeometry, millWheelMaterial, wheelFrameGeometry } from './riverworks-art.ts';
import { fx } from './fx.ts';

const CAP = 8;
const MOVE_M = 10;

export class Riverworks {
  /** For specs (window.__tfRiverworks). */
  readonly info = {
    on: true, reach: 0, hidden: false, mills: [] as Mill[], fords: [] as Ford[], weirs: [] as Weir[],
    shown: { mills: 0, fords: 0, stones: 0, weirs: 0, panels: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly house: THREE.InstancedMesh;
  private readonly wheel: THREE.InstancedMesh;
  private readonly frame: THREE.InstancedMesh;
  private readonly foam: THREE.InstancedMesh;
  private readonly stone: THREE.InstancedMesh;
  private readonly ripple: THREE.InstancedMesh;
  private readonly path: THREE.Mesh;
  private readonly panel: THREE.InstancedMesh;
  private readonly trap: THREE.InstancedMesh;
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = riverworksOn(search);
    this.root.name = 'tf-riverworks';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    this.house = new THREE.InstancedMesh(millHouseGeometry(), solid, CAP);
    this.wheel = new THREE.InstancedMesh(millWheelGeometry(), millWheelMaterial(fx.time), CAP);
    this.frame = new THREE.InstancedMesh(wheelFrameGeometry(MILL.wheel.z - (MILL.house.z + MILL.house.d / 2)), solid, CAP);
    this.foam = new THREE.InstancedMesh(foamGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0 }), CAP);
    this.foam.renderOrder = 1;
    this.stone = new THREE.InstancedMesh(steppingStoneGeometry(), solid, 160);
    this.ripple = new THREE.InstancedMesh(foamGeometry(), this.foam.material, 160);
    this.ripple.renderOrder = 1;
    this.path = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.path.renderOrder = -1;
    this.path.receiveShadow = true;
    this.path.frustumCulled = false;
    this.path.raycast = () => undefined;
    this.root.add(this.path);
    this.panel = new THREE.InstancedMesh(wattlePanelGeometry(), solid, 96);
    this.trap = new THREE.InstancedMesh(basketTrapGeometry(), solid, CAP);
    for (const m of [this.house, this.wheel, this.frame, this.foam, this.stone, this.ripple, this.panel, this.trap]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = m !== this.foam && m !== this.ripple;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfRiverworks?: unknown }).__tfRiverworks = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}`;
    if (key !== this.key) {
      this.key = key;
      const e = washEnv(st);
      const ws = e ? washPlaces(e, st.seed) : [];
      this.info.mills = e ? mills(e, st.seed, ws) : [];
      this.info.fords = e ? fords(e, st.seed, [...ws, ...this.info.mills]) : [];
      this.info.weirs = e ? weirs(e, st.seed, [...ws, ...this.info.mills, ...this.info.fords]) : [];
      this.last.reach = -1;
    }
    const reach = !st.batterySaver && !this.info.hidden ? MILL.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(cam, reach);
    this.refillFords(game, cam, reach);
    this.refillWeirs(cam, reach);
  }

  /** R3: the weirs' wattle panels standing in the water along the V's arms, the basket trap at the apex. */
  private refillWeirs(cam: THREE.Vector3, reach: number): void {
    const near = this.info.weirs.filter((w) => Math.hypot(w.x - cam.x, w.z - cam.z) <= reach).slice(0, CAP);
    let n = 0;
    near.forEach((w, i) => {
      for (const p of w.panels) {
        if (n >= 96) break;
        this.dummy.position.set(p.x, w.surface, p.z);
        // the panel's own x runs along the arm
        this.dummy.rotation.set(0, p.yaw - Math.PI / 2, 0);
        this.dummy.scale.set(p.len / 1.5, 1, 1);
        this.dummy.updateMatrix();
        this.panel.setMatrixAt(n, this.dummy.matrix);
        this.panel.setColorAt(n++, this.col.setRGB(1, 1, 1));
      }
      this.set(this.trap, i, w.trap.x, w.surface, w.trap.z, w.trap.yaw, 1);
    });
    this.panel.count = n;
    this.trap.count = near.length;
    for (const m of [this.panel, this.trap]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { ...this.info.shown, weirs: near.length, panels: n };
  }

  /** R2: the stepping stones (their tops a hand above the water), the white water round them, the paths up the banks. */
  private refillFords(game: Game, cam: THREE.Vector3, reach: number): void {
    const near = this.info.fords.filter((f) => Math.hypot(f.x - cam.x, f.z - cam.z) <= reach);
    let n = 0;
    for (const f of near) for (const st of f.stones) {
      if (n >= 160) break;
      this.dummy.position.set(st.x, f.surface + 0.16 + 0.06 * (st.s - 1), st.z);
      this.dummy.rotation.set(0, st.rot, 0);
      this.dummy.scale.set(st.s, 1, st.s);
      this.dummy.updateMatrix();
      this.stone.setMatrixAt(n, this.dummy.matrix);
      this.stone.setColorAt(n, this.col.setRGB(1, 1, 1));
      // the current breaks on the stone's upstream face and trails away downstream (the frame's +x)
      this.dummy.position.set(st.x, f.surface + 0.03, st.z);
      this.dummy.rotation.set(0, f.yaw, 0);
      this.dummy.scale.set(0.3 * st.s, 1, 0.55 * st.s);
      this.dummy.updateMatrix();
      this.ripple.setMatrixAt(n, this.dummy.matrix);
      this.ripple.setColorAt(n, this.col.setRGB(1, 1, 1));
      n++;
    }
    this.stone.count = n;
    this.ripple.count = n;
    for (const m of [this.stone, this.ripple]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.path.geometry.dispose();
    this.path.geometry = fordPathGeometry(near, (x, z) => game.heightAt(x, z), FORD.path);
    this.info.shown = { ...this.info.shown, fords: near.length, stones: n };
  }

  private set(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, v: number): void {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.setScalar(1);
    this.dummy.updateMatrix();
    m.setMatrixAt(i, this.dummy.matrix);
    m.setColorAt(i, this.col.setRGB(v, v, v));
  }

  private refill(cam: THREE.Vector3, reach: number): void {
    const near = this.info.mills.filter((m) => Math.hypot(m.x - cam.x, m.z - cam.z) <= reach).slice(0, CAP);
    near.forEach((m, i) => {
      const v = 0.9 + 0.2 * m.tint;
      const h = partAt(m, 0, MILL.house.z);
      this.set(this.house, i, h.x, m.ground - 0.05, h.z, m.yaw, v);
      const w = partAt(m, MILL.wheel.x, MILL.wheel.z);
      // the axle 0.5 m lower than the wheel's radius above the water: the bottom paddles are under
      const ay = m.surface + MILL.wheel.r - 0.5;
      // the wheel turns its bottom downstream: the geometry turns that way toward +x, so face it about for flow −1
      const down = m.yaw + (m.flow < 0 ? Math.PI : 0);
      this.set(this.wheel, i, w.x, ay, w.z, down, v);
      this.set(this.frame, i, w.x, ay, w.z, m.yaw, v);
      this.set(this.foam, i, w.x, m.surface + 0.04, w.z, down, 1);
    });
    for (const m of [this.house, this.wheel, this.frame, this.foam]) {
      m.count = near.length;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { ...this.info.shown, mills: near.length };
  }
}
