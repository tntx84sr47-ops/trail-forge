/**
 * GFX-22 (ITEMS/GFX): draws item-moment-model.ts. On a repair, sparks / stars rise from the hero's hands and a bright
 * glint runs along the held tool (an additive strip, child of the tool, 0.75 s). On a break, chips / metal bits / dust
 * drop from the hands with a dull puff (an additive sphere, 0.3 s). Particles go through the game's own GpuParticles
 * (ActionFx.burst), so the particle budget per quality stays the one already set. One glint and one flash at a time.
 * Off with ?itemfx=0. QA readout: window.__tfItemMoment.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { flashAt, glintAt, momentOf, type Moment } from './item-moment-model.ts';
import { grimeWorld, workGrime, workGrimeOn } from '../actors/work-grime-model.ts';
import { memberTool, memberView } from '../net/remote-held-model.ts';

const WORK_ON = workGrimeOn();
if (typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__tfWorkGrime = workGrime;

export function itemFxOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('itemfx') !== '0';
}

/** A soft round dot (alpha falls off to the edge), shared by every break puff. */
let dot: THREE.DataTexture | null = null;
function softDot(): THREE.DataTexture {
  if (dot) return dot;
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / ((n - 1) / 2);
      const a = Math.max(0, 1 - r);
      data.set([255, 255, 255, Math.round(255 * a * a)], (y * n + x) * 4);
    }
  dot = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  dot.magFilter = dot.minFilter = THREE.LinearFilter;
  dot.needsUpdate = true;
  return dot;
}

type Burst = (k: Moment['bursts'][number]['k'], x: number, y: number, z: number, n: number) => void;
type Ev = { type: string; key?: string; args?: Record<string, unknown>; pid?: string };

export class ItemMoment {
  private readonly on = itemFxOn();
  private glint: { mesh: THREE.Mesh; t: number } | null = null;
  private readonly tmpBox = new THREE.Box3();
  private readonly inv = new THREE.Matrix4();
  private readonly mm = new THREE.Matrix4();
  private flash: { mesh: THREE.Sprite; t: number } | null = null;
  private readonly box = new THREE.Box3();
  private readonly v = new THREE.Vector3();
  /** QA only: hold the glint / puff at this time (s) of its run, for a screenshot; null = live. */
  freezeAt: number | null = null;
  readonly stats = { repairs: 0, breaks: 0, glints: 0, flashes: 0, last: '' as string };
  private readonly glintMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly flashMat = new THREE.SpriteMaterial({ map: softDot(), color: 0xd8ccb2, transparent: true, opacity: 0, depthWrite: false });

  private readonly scene: THREE.Scene;
  private readonly hero: () => THREE.Object3D | null | undefined;

  constructor(scene: THREE.Scene, hero: () => THREE.Object3D | null | undefined) {
    this.scene = scene;
    this.hero = hero;
    if (this.on) (globalThis as { __tfItemMoment?: ItemMoment }).__tfItemMoment = this;
  }

  /** Hands position of the local hero: the held-tool socket when there is one, else chest height. */
  private hands(): THREE.Vector3 | null {
    const root = this.hero();
    if (!root) return null;
    const tool = root.getObjectByName('hero-held-tool');
    if (tool) return tool.getWorldPosition(this.v);
    root.getWorldPosition(this.v);
    this.v.y += 1.0;
    return this.v;
  }

  handle(ev: Ev, activeId: string, burst: Burst): void {
    if (WORK_ON && ev.type === 'gatherHit') {
      // GFX-64: the hit dirties the tool that made it (resin, stone dust, grass juice), the hero's or another member's
      const st = grimeWorld.state as GameState | null;
      const pid = ev.pid || activeId;
      if (st) workGrime.hit(pid, memberTool(memberView(st, pid)), (ev as { kind?: string }).kind ?? '');
    }
    if (!this.on) return;
    const m = momentOf(ev, activeId);
    if (!m) return;
    const at = this.hands();
    if (!at) return;
    const { x, y, z } = at;
    for (const b of m.bursts) burst(b.k, x, y + (m.kind === 'repair' ? 0.05 : 0), z, b.n);
    this.stats.last = `${m.kind}:${m.item}:${m.stuff}`;
    if (m.kind === 'repair') {
      this.stats.repairs++;
      this.startGlint();
    } else {
      this.stats.breaks++;
      this.startFlash(x, y, z);
    }
  }

  /** The socket-space box of what the hand holds right now (the socket's content is swapped, e.g. a hammer while repairing). */
  private heldBox(socket: THREE.Object3D): boolean {
    socket.updateMatrixWorld(true);
    const inv = this.inv.copy(socket.matrixWorld).invert();
    this.box.makeEmpty();
    socket.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      this.tmpBox.copy(mesh.geometry.boundingBox!).applyMatrix4(this.mm.multiplyMatrices(inv, mesh.matrixWorld));
      this.box.union(this.tmpBox);
    });
    return !this.box.isEmpty();
  }

  private startGlint(): void {
    this.endGlint();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.glintMat);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), this.haloMat);
    halo.raycast = () => {};
    mesh.add(halo);
    mesh.name = 'item-glint';
    mesh.renderOrder = 5;
    mesh.raycast = () => {};
    mesh.visible = false;
    this.scene.add(mesh);
    this.glint = { mesh, t: 0 };
    this.stats.glints++;
  }

  private endGlint(): void {
    if (!this.glint) return;
    this.scene.remove(this.glint.mesh);
    this.glint.mesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.glint = null;
  }

  /** Puts the glint at u (0 grip … 1 tip) along the longest axis of what the hand holds; at the hands if it holds nothing. */
  private placeGlint(mesh: THREE.Mesh, u: number): void {
    const socket = this.hero()?.getObjectByName('hero-held-tool');
    if (socket && this.heldBox(socket)) {
      const s = this.box.getSize(this.v);
      const axis: 'x' | 'y' | 'z' = s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z';
      this.box.getCenter(this.v);
      this.v[axis] = this.box.min[axis] + (this.box.max[axis] - this.box.min[axis]) * u;
      mesh.position.copy(this.v.applyMatrix4(socket.matrixWorld));
    } else {
      const h = this.hands();
      if (h) mesh.position.copy(h);
    }
  }

  private startFlash(x: number, y: number, z: number): void {
    if (this.flash) this.scene.remove(this.flash.mesh);
    const mesh = new THREE.Sprite(this.flashMat);
    mesh.name = 'item-break-puff';
    mesh.position.set(x, y, z);
    mesh.raycast = () => {};
    this.scene.add(mesh);
    this.flash = { mesh, t: 0 };
    this.stats.flashes++;
  }

  /** Per frame. */
  update(dt: number): void {
    if (this.glint) {
      const g = this.glint;
      g.t = this.freezeAt ?? g.t + dt;
      const { u, a } = glintAt(g.t);
      if (a <= 0 && g.t > 0) this.endGlint();
      else {
        this.placeGlint(g.mesh, u);
        g.mesh.visible = true;
        g.mesh.scale.setScalar(0.6 + 0.8 * a);
        this.glintMat.opacity = 0.95 * a;
        this.haloMat.opacity = 0.25 * a;
      }
    }
    if (this.flash) {
      const f = this.flash;
      f.t = this.freezeAt !== null ? Math.min(this.freezeAt, 0.12) : f.t + dt;
      const { s, a } = flashAt(f.t);
      if (a <= 0 && f.t > 0) {
        this.scene.remove(f.mesh);
        this.flash = null;
      } else {
        f.mesh.scale.setScalar(0.75 * s);
        this.flashMat.opacity = a;
      }
    }
  }

  /** QA: is a glint / puff on screen now. */
  get active(): { glint: boolean; flash: boolean } {
    return { glint: !!this.glint, flash: !!this.flash };
  }
}
