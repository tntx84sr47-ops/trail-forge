/**
 * WQ4 A3 — road travellers drawn (shared/world/travellers.ts). The same villager figure as the village folk, with a
 * travel bundle on the back and a walking staff. They walk, drink at a spring, sit on a bench and rest in the far
 * village. Only the ones near the player get a figure (at most TRAVEL.max per world anyway); the rest cost nothing.
 */
import * as THREE from 'three';
import type { Game, NpcState } from '@shared/types.ts';
import { travellerPlans, travellerAt, travellerWhen, type TravellerClip, type TravellerPose } from '@shared/world/travellers.ts';
import { createVillager } from '../../actors/npc-look';
import { npcLife } from '../../actors/npc-life';
import { turnToward } from '../../actors/npc-style';
import type { Poser } from '../../actors/pose';
import { roadsideCtx } from './roadside-mesh';

/** WQ4 A4: the traveller you are talking to turns to you (only while standing) until this clock (performance.now ms). */
export const travellerFace: { id: string | null; until: number } = { id: null, until: 0 };

/** Figures are drawn within this distance of the player (m). */
export const TRAVELLER_DRAW_M = 140;

export class TravellerView {
  readonly group = new THREE.Group();
  readonly stats: {
    plans: number;
    shown: number;
    poses: TravellerPose[];
    /** QA / e2e: a world time when traveller i is stopped with this clip at a sight ('rs:') or a village. */
    when?: (i: number, clip: TravellerClip, at?: string) => number | null;
  } = { plans: 0, shown: 0, poses: [] };
  private plans: ReturnType<typeof travellerPlans> = [];
  private figs = new Map<string, THREE.Group>();
  private pack = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 1 });
  private roll = new THREE.MeshStandardMaterial({ color: 0x4f6b4a, roughness: 1 });
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 });

  update(game: Game, dt: number): void {
    const c = roadsideCtx(game);
    const plans = c ? travellerPlans(c) : [];
    this.stats.plans = plans.length;
    this.plans = plans;
    this.stats.when ??= (i, clip, at) => (this.plans[i] ? travellerWhen(this.plans[i]!, clip, at) : null);
    const t = game.state.simTime ?? 0;
    const p = game.state.player.position;
    const poses = plans.map((q) => travellerAt(q, t));
    this.stats.poses = poses;
    const keep = new Set<string>();
    for (const [i, pose] of poses.entries()) {
      if (Math.hypot(pose.x - p.x, pose.z - p.z) > TRAVELLER_DRAW_M) continue;
      keep.add(pose.id);
      const plan = plans[i]!;
      let m = this.figs.get(pose.id);
      const fresh = !m;
      if (!m) {
        m = createVillager({ id: pose.id, palette: plan.palette, gender: plan.gender, role: plan.elder ? 'elder' : 'adult', profession: 'villager', x: pose.x, y: 0, z: pose.z } as unknown as NpcState);
        this.dress(m);
        m.name = pose.id;
        this.figs.set(pose.id, m);
        this.group.add(m);
      }
      m.position.set(pose.x, game.heightAt(pose.x, pose.z) + pose.lift, pose.z);
      const faceMe = travellerFace.id === pose.id && performance.now() < travellerFace.until && pose.clip === 'idle';
      const yaw = faceMe ? Math.atan2(p.x - pose.x, p.z - pose.z) : pose.yaw;
      m.rotation.y = fresh ? yaw : turnToward(m.rotation.y, yaw, dt);
      const poser = m.userData.poser as Poser | undefined;
      if (poser) {
        poser.setAnim(pose.clip);
        poser.update(Math.min(dt, 0.1));
        npcLife(m, { x: pose.x, z: pose.z, yaw: pose.yaw, role: plan.elder ? 'elder' : 'adult', profession: 'villager', anim: pose.clip } as never, pose.clip, dt, p);
      }
      const staff = m.getObjectByName('trav-staff');
      if (staff) staff.visible = pose.clip !== 'sit';
    }
    for (const [id, m] of this.figs) {
      if (keep.has(id)) continue;
      this.group.remove(m);
      this.figs.delete(id);
    }
    this.stats.shown = this.figs.size;
  }

  /** A bundle with a rolled blanket on the back and a staff in hand: reads as "on the road", not "lives here". */
  private dress(m: THREE.Group): void {
    const j = m.userData.joints as { torso?: THREE.Object3D } | undefined;
    const back = j?.torso ?? (m.userData.hips as THREE.Object3D | undefined) ?? m;
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.18), this.pack);
    bag.position.set(0, j?.torso ? 0.25 : 1.15, -0.2);
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8), this.roll);
    bed.rotation.z = Math.PI / 2;
    bed.position.set(0, (j?.torso ? 0.25 : 1.15) + 0.24, -0.2);
    back.add(bag, bed);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.6, 6), this.wood);
    staff.name = 'trav-staff';
    staff.position.set(0.32, 0.8, 0.18);
    m.add(staff);
  }
}
