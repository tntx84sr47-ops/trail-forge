/**
 * GFX-38 (ITEMS/GFX): the armour stand at home (gear-stand-model.ts). Beside the nearest player crate (≤ 20 m) that holds
 * worn gear, a wooden dummy stands on a clear side (not where the GFX-37 tool rack stands) and wears that gear: the hero's
 * own worn-gear meshes (gear-meshes.ts applyWornGear, read-only) on sockets at the hero's body heights, with the GFX-16 wear
 * look (gearLook). One stand, rebuilt only when the pieces or their look change (checked 4× a second). Hides under
 * draw-call pressure like GFX-7 (≥ 145, back at ≤ 125). Off with ?gearstand=0. QA readout: window.__tfGearStand.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { contentsOf, isContainer } from '@shared/container.ts';
import { applyWornGear, clearGroup, type GearSockets } from '../actors/gear-meshes.ts';
import { WORN_GEAR_IDS } from '../actors/gear-worn-ids.ts';
import { applyCondition } from '../actors/held-look.ts';
import { SpotWeather } from './drop-weather.ts';
import { gearLook } from '../actors/gear-wear-model.ts';
import { homeRackSpot } from './home-rack-model.ts';
import type { HomeRack } from './home-rack.ts';
import { STAND, standKey, standPieces, type StandPiece } from './gear-stand-model.ts';
import { decorAllow } from './decor-budget.ts';

export const GEAR_STAND_NEAR = 20;
const WORN: ReadonlySet<string> = new Set(WORN_GEAR_IDS);

export function gearStandOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('gearstand') !== '0';
}

/** A dressmaker's dummy: round foot, post, a padded sackcloth torso, shoulder bar and a ball head (origin on the ground). */
function dummyGeometry(): { wood: THREE.BufferGeometry; cloth: THREE.BufferGeometry } {
  const wood: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.2, 0.24, 0.06, 12).translate(0, 0.03, 0),
    new THREE.CylinderGeometry(0.03, 0.035, 0.9, 8).translate(0, 0.5, 0),
    new THREE.BoxGeometry(0.6, 0.045, 0.045).translate(0, 1.42, 0),
    new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6).translate(0, 1.54, 0),
  ];
  const cloth: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.15, 0.13, 0.5, 12).scale(1.12, 1, 0.82).translate(0, 1.18, 0),
    new THREE.SphereGeometry(0.15, 14, 10).scale(0.95, 1.06, 1).translate(0, 1.76, 0), // the hero's skull size and height (hats fit it)
  ];
  const merge = (ps: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(ps.map((p) => p.toNonIndexed()));
    for (const p of ps) p.dispose();
    return g;
  };
  return { wood: merge(wood), cloth: merge(cloth) };
}

export class GearStand {
  readonly group = new THREE.Group();
  private stand = new THREE.Group();
  private sockets: GearSockets;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private on = gearStandOn();
  private readonly rack: HomeRack | null;
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the crate whose stand is drawn, its pieces and where the stand stands. */
  crate: string | null = null;
  pieces: StandPiece[] = [];
  at3: { x: number; z: number; ry: number } | null = null;
  /** GFX-55: the dummy stands outside: rain, snow and frost on the gear and the dummy (e2e: weather.w). */
  readonly weather = new SpotWeather();

  constructor(parent: THREE.Object3D, rack: HomeRack | null = null) {
    this.rack = rack;
    this.group.name = 'gear-stand';
    const g = dummyGeometry();
    const wood = new THREE.Mesh(g.wood, new THREE.MeshStandardMaterial({ color: 0x80603f, roughness: 0.9, metalness: 0 }));
    const cloth = new THREE.Mesh(g.cloth, new THREE.MeshStandardMaterial({ color: 0xc9b48a, roughness: 0.95, metalness: 0 }));
    for (const m of [wood, cloth]) {
      m.userData.baseLook = null; // GFX-55: plain wood and cloth under the weather
      m.castShadow = true;
      m.receiveShadow = true;
      m.raycast = () => {};
    }
    this.stand.add(wood, cloth);
    const sock = (name: string, p: readonly number[]) => {
      const s = new THREE.Group();
      s.name = `gear-stand-${name}`;
      s.position.set(p[0]!, p[1]!, p[2]!);
      this.stand.add(s);
      return s;
    };
    this.sockets = {
      hat: sock('hat', STAND.hat),
      vest: sock('vest', STAND.vest),
      pants: sock('pants', STAND.pants),
      gloveL: sock('glove-l', STAND.gloveL),
      gloveR: sock('glove-r', STAND.gloveR),
      bootL: sock('boot-l', STAND.bootL),
      bootR: sock('boot-r', STAND.bootR),
      bag: sock('bag', STAND.bag),
    };
    this.stand.visible = false;
    this.group.add(this.stand);
    parent.add(this.group);
    (globalThis as { __tfGearStand?: GearStand }).__tfGearStand = this;
  }

  /** Once a frame, after HomeRack.sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    this.budgetOk = decorAllow('gear-stand', calls, now); // GFX-43a one shared budget: shed one at a time, least useful first
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    let crate: GameState['builds'][number] | null = null;
    let pieces: StandPiece[] = [];
    let best = GEAR_STAND_NEAR;
    for (const b of state.builds) {
      if (b.native || !isContainer(b) || (b.stage && b.stage !== 'done')) continue;
      const d = Math.hypot(b.x - focus.x, b.z - focus.z);
      if (d >= best) continue;
      const ps = standPieces(contentsOf(b), (id) => WORN.has(id));
      if (!ps.length) continue;
      best = d;
      crate = b;
      pieces = ps;
    }
    this.crate = crate?.uid ?? null;
    this.pieces = pieces;
    const rackAt = crate && this.rack?.crate === crate.uid ? this.rack.at3 : null;
    const key = crate ? `${standKey(crate.uid, pieces)}@${crate.x.toFixed(2)},${crate.z.toFixed(2)},${crate.rot.toFixed(2)}|${rackAt ? `${rackAt.x.toFixed(2)},${rackAt.z.toFixed(2)}` : ''}` : '';
    if (key === this.key) return this.stepWeather(state, now, false);
    this.key = key;
    this.stand.visible = !!crate;
    this.at3 = null;
    if (!crate) {
      for (const s of Object.values(this.sockets)) clearGroup(s);
      return this.stepWeather(state, now, false);
    }
    const spot = homeRackSpot(crate, state.builds, rackAt ? [rackAt] : []);
    this.at3 = spot;
    this.stand.position.set(spot.x, heightAt(spot.x, spot.z), spot.z);
    // Faces away from the crate: its local +z (the hero rig's front; the bag hangs at −z) along the outward direction, yaw ry.
    this.stand.rotation.set(0, spot.ry, 0);
    const eq: Record<string, string> = {};
    const gr: Record<string, number> = {};
    for (const p of pieces) {
      eq[p.slot] = p.id;
      gr[p.slot] = p.g;
    }
    applyWornGear(this.sockets, eq, gr);
    const look = new Map(pieces.map((p) => [`gear:${p.id}`, gearLook(p.cond)]));
    this.stand.traverse((o) => {
      const l = look.get(o.name);
      if (l) {
        o.userData.baseLook = l; // GFX-55: the weather is laid over this wear look
        applyCondition(o, l);
      }
      const m = o as THREE.Mesh;
      if (m.isMesh && o.parent !== this.stand) {
        m.castShadow = false;
        o.raycast = () => {};
      }
    });
    this.stepWeather(state, now, true);
  }

  /** GFX-55: step the dummy's weather (at its shoulders) and re-tint on a change or after a rebuild. */
  private stepWeather(state: GameState, now: number, fresh: boolean): void {
    const at = this.at3 ? { x: this.at3.x, y: this.stand.position.y + 1.4, z: this.at3.z } : null;
    this.weather.step(this.crate, this.stand, at, state, now, fresh);
  }

  /** Pieces worn by the dummy now (e2e and tests). */
  count(): number {
    if (!this.group.visible || !this.stand.visible) return 0;
    let n = 0;
    for (const s of [this.sockets.hat, this.sockets.vest, this.sockets.pants, this.sockets.gloveL, this.sockets.bootL, this.sockets.bag]) n += s.children.length;
    return n;
  }
}
