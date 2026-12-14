/**
 * GFX-13 (ITEMS/GFX): village caravans walk the world (caravan-view-model.ts). Draw-only: the sim is not touched.
 *  - Pack horse (village caravans): the real horse rig (coat, anatomy, gait from its own movement, mane sway) with the
 *    GFX-12 load built from the cargo, led on a rope by the village's trader (a copy of its look, walking).
 *  - Porter (camp caravans, no horse): the trader walks with the villager rig's own log / rock / sack in its arms.
 * At most 2 nearest caravans within 90 m; meshes are made on first sight and disposed when the caravan leaves the
 * view or arrives. Off with ?caravans=0. QA readout: window.__tfCaravans.
 */
import * as THREE from 'three';
import type { GameState, HorseState, NpcState } from '@shared/types.ts';
import { createHorseMesh, createNpcMesh } from '../actors/fauna.ts';
import { faunaMotion } from '../actors/animal-rig';
import { updateFaunaClip } from '../actors/glb-fauna';
import { disposeHorseAnatomy, swayHorseHair, syncHorseAnatomy } from '../actors/horse-anatomy-live.ts';
import { syncHorseLoad } from '../actors/horse-load.ts';
import { paintHorse } from '../render/world2/horse-coat.ts';
import type { Poser } from '../actors/pose';
import { caravanBag, caravansShown, leaderAt, porterCargo } from './caravan-view-model.ts';

type Caravan = GameState['caravans'][number];
type Entry = { horse: THREE.Group | null; h: HorseState | null; leader: THREE.Group; n: NpcState; rope: THREE.Line | null };

export function caravansOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('caravans') !== '0';
}

const ROPE_MAT = new THREE.LineBasicMaterial({ color: 0x5a4028 });
const V = new THREE.Vector3();

/** A walking copy of the caravan's trader (never the live NPC: the village sim keeps it at home). */
function leaderNpc(state: GameState, c: Caravan): NpcState {
  const real = state.npcs.find((n) => n.id === c.members[0]) ?? state.npcs.find((n) => n.villageId === c.fromId && n.role !== 'child');
  let hash = 0;
  for (const ch of c.id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const base: NpcState = real
    ? { ...real }
    : ({ role: 'trader', mood: 'trade', gender: hash & 1 ? 'f' : 'm', palette: Math.abs(hash) % 8, profession: 'trader', job: 'idle', jobT: 0, age: 30, cool: 0, hp: 10, maxHp: 10, knockedOutT: 0, taskKind: 'idle', taskTargetId: null } as unknown as NpcState);
  return { ...base, id: `cvl-${c.id}`, villageId: c.fromId, x: c.x, y: 0, z: c.z, homeX: c.x, homeZ: c.z, tx: c.x, tz: c.z, yaw: c.yaw, anim: 'walk', hostile: false, hiredT: 0, hold: undefined, cargo: null };
}

export class CaravanView {
  readonly group = new THREE.Group();
  private items = new Map<string, Entry>();
  private on = caravansOn();
  /** QA: ids drawn last frame and whether each has a horse / a porter's cargo. */
  readonly shown: { id: string; horse: boolean; cargo: string | null; x: number; y: number; z: number; lx: number; lz: number }[] = [];

  constructor(parent: THREE.Object3D) {
    this.group.name = 'caravans';
    parent.add(this.group);
    if (this.on) (globalThis as { __tfCaravans?: CaravanView }).__tfCaravans = this;
  }

  sync(state: GameState, dt: number, focus: { x: number; z: number }, heightAt: (x: number, z: number) => number): void {
    if (!this.on) return;
    const want = caravansShown(state.caravans, focus.x, focus.z);
    const keep = new Set(want.map((c) => c.id));
    for (const [id, e] of this.items) if (!keep.has(id)) this.drop(id, e);
    this.shown.length = 0;
    for (const c of want) {
      let e = this.items.get(c.id);
      if (!e) {
        const n = leaderNpc(state, c);
        const leader = createNpcMesh(n);
        this.group.add(leader);
        let horse: THREE.Group | null = null, h: HorseState | null = null, rope: THREE.Line | null = null;
        if (c.horse) {
          horse = createHorseMesh();
          this.group.add(horse);
          h = { id: `cvh-${c.id}`, x: c.x, y: 0, z: c.z, yaw: c.yaw, mounted: false, tamed: true, summoned: true, bag: caravanBag(c.cargo) as HorseState['bag'] };
          rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), ROPE_MAT);
          rope.frustumCulled = false;
          rope.raycast = () => {};
          this.group.add(rope);
        }
        e = { horse, h, leader, n, rope };
        this.items.set(c.id, e);
      }
      const distance = Math.hypot(c.x - focus.x, c.z - focus.z);
      // Leader (walks ahead of the horse, or carries the goods himself).
      const at = leaderAt(c);
      e.n.x = at.x; e.n.z = at.z; e.n.y = heightAt(at.x, at.z); e.n.yaw = c.yaw;
      const res = c.horse ? null : porterCargo(c.cargo);
      e.leader.position.set(e.n.x, e.n.y, e.n.z);
      e.leader.rotation.y = c.yaw;
      e.leader.visible = true;
      const poser = e.leader.userData.poser as Poser | undefined;
      if (poser) {
        poser.setAnim(res ? 'carry' : 'walk');
        poser.update(Math.min(dt, 0.1));
      }
      const cm = e.leader.userData.cargoMeshes as { log: THREE.Object3D; rock: THREE.Object3D; sack: THREE.Object3D } | undefined;
      if (cm) {
        cm.log.visible = res === 'wood';
        cm.rock.visible = res === 'stone';
        cm.sack.visible = res === 'food';
      }
      // Pack horse.
      if (e.horse && e.h) {
        const h = e.h;
        h.x = c.x; h.z = c.z; h.y = heightAt(c.x, c.z); h.yaw = c.yaw;
        const motion = faunaMotion(e.horse, 'horse');
        motion.update(h, dt, distance, h.y);
        updateFaunaClip(e.horse, 'horse', motion.movementSpeed, dt, false);
        e.horse.visible = true;
        paintHorse(e.horse, h);
        syncHorseAnatomy(e.horse, h);
        swayHorseHair(e.horse, motion.movementSpeed, dt);
        syncHorseLoad(e.horse, h, distance);
        // Lead rope: the leader's hand height → the horse's head.
        const head = e.horse.userData.motionHead as THREE.Object3D | undefined;
        if (e.rope && head) {
          head.getWorldPosition(V);
          const pos = e.rope.geometry.getAttribute('position') as THREE.BufferAttribute;
          pos.setXYZ(0, e.n.x, e.n.y + 0.95, e.n.z);
          pos.setXYZ(1, V.x, V.y - 0.15, V.z);
          pos.needsUpdate = true;
        }
      }
      this.shown.push({ id: c.id, horse: !!e.horse, cargo: res, x: c.x, y: e.h?.y ?? e.n.y, z: c.z, lx: e.n.x, lz: e.n.z });
    }
  }

  private drop(id: string, e: Entry): void {
    if (e.horse) {
      disposeHorseAnatomy(e.horse);
      this.group.remove(e.horse);
    }
    this.group.remove(e.leader);
    if (e.rope) {
      e.rope.geometry.dispose();
      this.group.remove(e.rope);
    }
    this.items.delete(id);
  }
}
