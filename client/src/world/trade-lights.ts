/**
 * GFX-35 (ITEMS/GFX): trade lights at night (trade-lights-model.ts). A small iron lantern at every trade place the other
 * ITEMS/GFX layers draw near the player — under an open stall's awning (GFX-31), on a pole behind a hub table (GFX-26),
 * under a notice board's roof (GFX-33), beside a price slate (GFX-34) — read from their public QA fields, so a lantern
 * stands exactly where its place is drawn. Lit from dusk to dawn with a twilight fade: a warm glowing core and an
 * additive halo; no real lights (phone FPS; LEAD's lamp-post light pool stays as it is).
 * Cost: up to 4 instanced draws (frames, poles, cores, halos), places refreshed twice a second, the glow set per frame on
 * two shared materials; nothing drawn by day. Off with ?tradelights=0. QA readout: window.__tfTradeLights.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { AWNING } from './shop-awning-model.ts';
import { TABLE } from './hub-stall-model.ts';
import { BOARD } from './order-board-model.ts';
import { SLATE } from './price-slate-model.ts';
import type { ShopAwning } from './shop-awning.ts';
import type { HubStall } from './hub-stall.ts';
import type { OrderBoard } from './order-board.ts';
import type { PriceSlate } from './price-slate.ts';
import { boardLamp, glowAt, lampsKey, slateLamp, stallLamp, tableLamp, type LampAt } from './trade-lights-model.ts';

const MAX = 24;
const WARM = 0xffb04a;

export function tradeLightsOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('tradelights') !== '0';
}

/** An iron lantern: base plate, four corner bars, a pyramid cap and a ring; origin at the lantern's centre. */
function frameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.15, 0.02, 0.15).translate(0, -0.1, 0)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(new THREE.BoxGeometry(0.014, 0.2, 0.014).translate(sx * 0.065, 0, sz * 0.065));
  parts.push(new THREE.ConeGeometry(0.11, 0.08, 4).rotateY(Math.PI / 4).translate(0, 0.14, 0));
  parts.push(new THREE.TorusGeometry(0.025, 0.006, 4, 8).translate(0, 0.2, 0));
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class TradeLights {
  readonly group = new THREE.Group();
  private frames: THREE.InstancedMesh;
  private poles: THREE.InstancedMesh;
  private cores: THREE.InstancedMesh;
  private halos: THREE.InstancedMesh;
  private coreMat: THREE.MeshStandardMaterial;
  private haloMat: THREE.MeshBasicMaterial;
  private readonly src: { awning: ShopAwning; stall: HubStall; board: OrderBoard; slate: PriceSlate };
  private key = '';
  private at = -1;
  private on = tradeLightsOn();
  /** QA / e2e: the lantern places now (world), and how lit they are (0 day … 1 night). */
  lamps: { x: number; y: number; z: number; kind: string }[] = [];
  glow = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(parent: THREE.Object3D, src: { awning: ShopAwning; stall: HubStall; board: OrderBoard; slate: PriceSlate }) {
    this.src = src;
    this.group.name = 'trade-lights';
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
      const mesh = new THREE.InstancedMesh(g, mat, MAX);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.name = name;
      this.group.add(mesh);
      return mesh;
    };
    const iron = new THREE.MeshStandardMaterial({ color: 0x2b2826, roughness: 0.6, metalness: 0.5 });
    this.frames = inst(frameGeometry(), iron, 'trade-lights-frame');
    this.poles = inst(new THREE.CylinderGeometry(0.03, 0.04, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x6e5034, roughness: 0.9, metalness: 0 }), 'trade-lights-pole');
    this.coreMat = new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: WARM, emissiveIntensity: 0, roughness: 0.4, metalness: 0 });
    this.cores = inst(new THREE.BoxGeometry(0.1, 0.15, 0.1), this.coreMat, 'trade-lights-core');
    this.haloMat = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.halos = inst(new THREE.SphereGeometry(0.32, 10, 8), this.haloMat, 'trade-lights-halo');
    this.halos.renderOrder = 2;
    parent.add(this.group);
    (globalThis as { __tfTradeLights?: TradeLights }).__tfTradeLights = this;
  }

  /** Once a frame, after the trade layers. */
  update(state: GameState, heightAt: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    this.glow = glowAt(state.timeOfDay ?? 0.5);
    this.coreMat.emissiveIntensity = 2.4 * this.glow;
    this.haloMat.opacity = 0.32 * this.glow;
    this.group.visible = this.glow > 0;
    if (!this.group.visible || now - this.at < 0.5) return;
    this.at = now;
    const out: { x: number; y: number; z: number; kind: string; ry: number }[] = [];
    const put = (ox: number, oy: number, oz: number, ry: number, p: LampAt) => {
      const c = Math.cos(ry);
      const s = Math.sin(ry);
      out.push({ x: ox + p.x * c + p.z * s, y: oy + p.y, z: oz - p.x * s + p.z * c, kind: p.kind, ry });
    };
    // Each source layer is drawn only when its own budget allows; follow its visibility.
    if (this.src.awning.group.visible)
      for (const st of this.src.awning.stalls) {
        const a = AWNING[Math.max(0, Math.min(AWNING.length - 1, st.tier))];
        put(st.x, st.y, st.z, st.rot, stallLamp(a.front, a.d));
      }
    if (this.src.stall.group.visible) for (const t of this.src.stall.stalls) put(t.tx, heightAt(t.tx, t.tz), t.tz, t.a + Math.PI / 2, tableLamp(TABLE.d));
    if (this.src.board.group.visible) for (const b of this.src.board.spots) put(b.bx, heightAt(b.bx, b.bz), b.bz, b.a + Math.PI / 2, boardLamp(BOARD.low, BOARD.h));
    if (this.src.slate.group.visible) for (const s of this.src.slate.spots) put(s.sx, heightAt(s.sx, s.sz), s.sz, s.a + Math.PI / 2, slateLamp(SLATE.w, SLATE.foot));
    const lamps = out.slice(0, MAX);
    // A standing lantern sits on the ground (its base plate 0.1 below its centre).
    for (const l of lamps) if (l.kind === 'stand') l.y = heightAt(l.x, l.z) + 0.11;
    this.lamps = lamps.map(({ x, y, z, kind }) => ({ x, y, z, kind }));
    const key = lampsKey(lamps);
    if (key === this.key) return;
    this.key = key;
    let np = 0;
    lamps.forEach((l, i) => {
      this.q.setFromEuler(this.e.set(0, l.ry, 0));
      this.v.set(l.x, l.y, l.z);
      this.frames.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
      this.cores.setMatrixAt(i, this.m);
      this.halos.setMatrixAt(i, this.m);
      if (l.kind === 'pole') {
        const g = heightAt(l.x, l.z);
        this.poles.setMatrixAt(np++, this.m.compose(this.v.set(l.x, g, l.z), this.q, this.s.set(1, l.y + 0.22 - g, 1)));
      }
    });
    for (const mesh of [this.frames, this.cores, this.halos]) {
      mesh.count = lamps.length;
      mesh.visible = lamps.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.poles.count = np;
    this.poles.visible = np > 0;
    this.poles.instanceMatrix.needsUpdate = true;
  }

  /** Lanterns drawn and lit now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.frames.count : 0;
  }
}
