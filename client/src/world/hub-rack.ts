/**
 * GFX-27 (ITEMS/GFX): the hub rack — gear for sale (hub-rack-model.ts). At the nearest exchange hub (≤ 30 m) a wooden
 * rack stands at the end of the GFX-26 table (it reads HubStall's placement) and the gear lots resting there hang on it,
 * head up: the game's own shaped tool meshes (tool-meshes.ts, as in the hand) with the lot's own grade / wear look
 * (GFX-15). At most RACK_MAX tools, a few small meshes each, no shadows on the tools; rebuilt only when the lots or their
 * look change (checked 4× a second). Hides under draw-call pressure like GFX-7 (≥ 145 calls, back at ≤ 125).
 * Off with ?hubrack=0. QA readout: window.__tfHubRack.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { shapedToolMesh, SHAPED_TOOLS } from '../actors/tool-meshes.ts';
import { applyCondition } from '../actors/held-look.ts';
import { toolLook } from '../actors/held-look-model.ts';
import { TABLE } from './hub-stall-model.ts';
import type { HubStall } from './hub-stall.ts';
import { hookX, RACK, rackItems, rackKey, type RackItem } from './hub-rack-model.ts';

export const RACK_NEAR = 30;
const SHAPED: ReadonlySet<string> = new Set(SHAPED_TOOLS);

export function hubRackOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hubrack') !== '0';
}

/** Two posts on feet and a hook bar, origin on the ground under the bar's centre (GFX-37 home rack: smaller w / h). */
export function rackGeometry(w: number = RACK.w, h: number = RACK.h): THREE.BufferGeometry {
  const half = w / 2 + 0.1;
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(w + 0.32, 0.05, 0.05).translate(0, h, 0)];
  for (const sx of [-1, 1]) {
    parts.push(new THREE.BoxGeometry(0.07, h + 0.06, 0.07).translate(sx * half, (h + 0.06) / 2, 0));
    parts.push(new THREE.BoxGeometry(0.08, 0.06, 0.5).translate(sx * half, 0.03, 0));
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class HubRack {
  readonly group = new THREE.Group();
  private frame: THREE.Mesh;
  private tools = new THREE.Group();
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = hubRackOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the hub whose rack is drawn, its items and where it stands. */
  hub: string | null = null;
  items: RackItem[] = [];
  at3: { x: number; z: number } | null = null;

  private readonly stall: HubStall;

  constructor(parent: THREE.Object3D, stall: HubStall) {
    this.stall = stall;
    this.group.name = 'hub-rack';
    this.frame = new THREE.Mesh(rackGeometry(), new THREE.MeshStandardMaterial({ color: 0x7a5636, roughness: 0.9, metalness: 0 }));
    this.frame.name = 'hub-rack-frame';
    this.frame.castShadow = true;
    this.frame.receiveShadow = true;
    this.frame.raycast = () => {};
    this.frame.visible = false;
    this.tools.name = 'hub-rack-tools';
    this.group.add(this.frame, this.tools);
    parent.add(this.group);
    (globalThis as { __tfHubRack?: HubRack }).__tfHubRack = this;
  }

  /** Once a frame, after HubStall.sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    let near: (typeof this.stall.stalls)[number] | null = null;
    let best = RACK_NEAR;
    for (const s of this.stall.stalls) {
      const d = Math.hypot(s.tx - focus.x, s.tz - focus.z);
      if (d < best) {
        best = d;
        near = s;
      }
    }
    this.hub = near?.v ?? null;
    this.items = near ? rackItems(state, near.v, (id) => SHAPED.has(id)) : [];
    const key = near ? `${rackKey(near.v, this.items)}@${near.tx.toFixed(1)},${near.tz.toFixed(1)}` : '';
    if (key === this.key) return;
    this.key = key;
    for (const c of [...this.tools.children]) c.removeFromParent();
    this.frame.visible = !!near;
    this.at3 = null;
    if (!near) return;
    // At the table's far end, in line with it (the table's long axis is rack-local x).
    const ry = near.a + Math.PI / 2;
    const off = TABLE.w / 2 + 0.75;
    const x = near.tx + off * Math.cos(ry);
    const z = near.tz - off * Math.sin(ry);
    const y = heightAt(x, z);
    this.at3 = { x, z };
    this.frame.position.set(x, y, z);
    this.frame.rotation.set(0, ry, 0);
    this.tools.position.set(x, y, z);
    this.tools.rotation.set(0, ry, 0);
    this.items.forEach((it, i) => {
      const mesh = shapedToolMesh(it.id);
      if (!mesh) return;
      mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.castShadow = false;
        o.raycast = () => {};
      });
      applyCondition(mesh, toolLook(it.g, it.cond));
      // Tool heads are built at −y with the grip at the origin: a half turn hangs it head up, its top on the bar.
      mesh.rotation.set(0, 0, Math.PI);
      const g = new THREE.Group();
      g.name = `hub-rack:${it.id}`;
      g.add(mesh);
      g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      const c = box.getCenter(new THREE.Vector3());
      mesh.position.set(-c.x, -box.max.y, -c.z);
      g.position.set(hookX(i, this.items.length), RACK.h + 0.03, 0.05);
      this.tools.add(g);
    });
  }

  /** Tools hanging now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.tools.children.length : 0;
  }
}
