/**
 * GFX-37 (ITEMS/GFX): your tools on the rack at home (home-rack-model.ts). Beside the nearest player crate (≤ 20 m) that
 * holds shaped tools, a small wooden rack (the GFX-27 frame, smaller) stands on a clear side, and those tools hang on it
 * head up as their real meshes (tool-meshes.ts, as in the hand) with their grade / wear look (GFX-15). A broken tool wears
 * a red repair tag on its hook. One crate only, at most HOME_RACK_MAX tools, no shadows on the tools; rebuilt only when the
 * contents or their look change (checked 4× a second). Hides under draw-call pressure like GFX-7 (≥ 145, back at ≤ 125).
 * Off with ?toolrack=0. QA readout: window.__tfHomeRack.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';
import { contentsOf, isContainer } from '@shared/container.ts';
import { shapedToolMesh, SHAPED_TOOLS } from '../actors/tool-meshes.ts';
import { applyCondition } from '../actors/held-look.ts';
import { SpotWeather } from './drop-weather.ts';
import { toolLook } from '../actors/held-look-model.ts';
import { rackGeometry } from './hub-rack.ts';
import { HOME_RACK, homeHookX, homeRackItems, homeRackKey, homeRackSpot, type HomeRackItem } from './home-rack-model.ts';
import { decorAllow } from './decor-budget.ts';

export const HOME_RACK_NEAR = 20;
const SHAPED: ReadonlySet<string> = new Set(SHAPED_TOOLS);

export function homeRackOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('toolrack') !== '0';
}

/** A red cloth tag: a small flat swatch hanging from a short cord, origin at the cord's top. */
export function tagGeometry(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.075, 0.1, 0.012).translate(0, -0.09, 0.03);
}

export class HomeRack {
  readonly group = new THREE.Group();
  private frame: THREE.Mesh;
  private tools = new THREE.Group();
  private tags: THREE.InstancedMesh;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private on = homeRackOn();
  private m = new THREE.Matrix4();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the crate whose rack is drawn, its tools and where the rack stands. */
  crate: string | null = null;
  items: HomeRackItem[] = [];
  at3: { x: number; z: number; ry: number } | null = null;
  /** GFX-55: the rack stands outside: rain, snow and frost on the tools and the frame (e2e: weather.w). */
  readonly weather = new SpotWeather();

  constructor(parent: THREE.Object3D) {
    this.group.name = 'home-rack';
    this.frame = new THREE.Mesh(rackGeometry(HOME_RACK.w, HOME_RACK.h), new THREE.MeshStandardMaterial({ color: 0x80603f, roughness: 0.92, metalness: 0 }));
    this.frame.name = 'home-rack-frame';
    this.frame.castShadow = true;
    this.frame.receiveShadow = true;
    this.frame.raycast = () => {};
    this.frame.visible = false;
    this.frame.userData.baseLook = null; // GFX-55: plain wood under the weather
    this.tools.name = 'home-rack-tools';
    this.tags = new THREE.InstancedMesh(tagGeometry(), new THREE.MeshStandardMaterial({ color: 0xc0281e, roughness: 0.85, metalness: 0 }), 8);
    this.tags.name = 'home-rack-tags';
    this.tags.count = 0;
    this.tags.visible = false;
    this.tags.raycast = () => {};
    this.tools.add(this.tags);
    this.group.add(this.frame, this.tools);
    parent.add(this.group);
    (globalThis as { __tfHomeRack?: HomeRack }).__tfHomeRack = this;
  }

  /** Once a frame after the buildings sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    this.budgetOk = decorAllow('home-rack', calls, now); // GFX-43a one shared budget: shed one at a time, least useful first
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    // The nearest finished player crate that holds a shaped tool (village stores are drawn as yards, GFX-8).
    let crate: GameState['builds'][number] | null = null;
    let items: HomeRackItem[] = [];
    let best = HOME_RACK_NEAR;
    for (const b of state.builds) {
      if (b.native || !isContainer(b) || (b.stage && b.stage !== 'done')) continue;
      const d = Math.hypot(b.x - focus.x, b.z - focus.z);
      if (d >= best) continue;
      const its = homeRackItems(contentsOf(b), (id) => SHAPED.has(id));
      if (!its.length) continue;
      best = d;
      crate = b;
      items = its;
    }
    this.crate = crate?.uid ?? null;
    this.items = items;
    const key = crate ? `${homeRackKey(crate.uid, items)}@${crate.x.toFixed(2)},${crate.z.toFixed(2)},${crate.rot.toFixed(2)}` : '';
    if (key === this.key) return this.stepWeather(state, now, false);
    this.key = key;
    for (const c of [...this.tools.children]) if (c !== this.tags) c.removeFromParent();
    this.frame.visible = !!crate;
    this.tags.count = 0;
    this.tags.visible = false;
    this.at3 = null;
    if (!crate) return this.stepWeather(state, now, false);
    const spot = homeRackSpot(crate, state.builds);
    const y = heightAt(spot.x, spot.z);
    this.at3 = spot;
    this.frame.position.set(spot.x, y, spot.z);
    this.frame.rotation.set(0, spot.ry, 0);
    this.tools.position.set(spot.x, y, spot.z);
    this.tools.rotation.set(0, spot.ry, 0);
    let tags = 0;
    items.forEach((it, i) => {
      const mesh = shapedToolMesh(it.id);
      if (!mesh) return;
      mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.castShadow = false;
        o.raycast = () => {};
      });
      mesh.userData.baseLook = toolLook(it.g, it.cond); // GFX-55: the weather is laid over this wear look
      applyCondition(mesh, mesh.userData.baseLook);
      // Tool heads are built at −y with the grip at the origin: a half turn hangs it head up, its top on the bar.
      mesh.rotation.set(0, 0, Math.PI);
      const g = new THREE.Group();
      g.name = `home-rack:${it.id}`;
      g.add(mesh);
      g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      const c = box.getCenter(new THREE.Vector3());
      mesh.position.set(-c.x, -box.max.y, -c.z);
      const hx = homeHookX(i, items.length);
      g.position.set(hx, HOME_RACK.h + 0.03, 0.05);
      this.tools.add(g);
      if (it.broken && tags < 8) this.tags.setMatrixAt(tags++, this.m.makeTranslation(hx + 0.07, HOME_RACK.h + 0.01, 0.04));
    });
    this.tags.count = tags;
    this.tags.visible = tags > 0;
    this.tags.instanceMatrix.needsUpdate = true;
    this.stepWeather(state, now, true);
  }

  /** GFX-55: step the rack's weather (at the hooks' height) and re-tint on a change or after a rebuild. */
  private stepWeather(state: GameState, now: number, fresh: boolean): void {
    const at = this.at3 ? { x: this.at3.x, y: this.frame.position.y + HOME_RACK.h, z: this.at3.z } : null;
    this.weather.step(this.crate, this.group, at, state, now, fresh);
  }

  /** Tools hanging now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.tools.children.length - 1 : 0;
  }

  /** Red repair tags drawn now. */
  tagCount(): number {
    return this.group.visible && this.tags.visible ? this.tags.count : 0;
  }
}
