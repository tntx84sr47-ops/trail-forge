/**
 * WQ4 A3 — road travellers drawn (shared/world/travellers.ts). The same villager figure as the village folk, with a
 * travel bundle on the back and a walking staff. They walk, drink at a spring, sit on a bench and rest in the far
 * village. Only the ones near the player get a figure (at most TRAVEL.max per world anyway); the rest cost nothing.
 * W5b: some of them lead a pack horse (shared/world/pack-horses.ts), tied at the village rail while they rest.
 */
import * as THREE from 'three';
import type { Game, NpcState } from '@shared/types.ts';
import { travellerPartners, travellerPlans, travellerAt, travellerWhen, type TravellerClip, type TravellerPose } from '@shared/world/travellers.ts';
import { createVillager } from '../../actors/npc-look';
import { batchRig, type RigBatch } from './rig-batch';
import { npcLife } from '../../actors/npc-life';
import { turnToward, villagerScene } from '../../actors/npc-style';
import type { Poser } from '../../actors/pose';
import { roadsideCtx } from './roadside-mesh';
import { createHorseMesh } from '../../actors/fauna';
import { mountOn as mountHorseAnatomyDefault } from '../../actors/horse-anatomy-live'; // ==== LEAD ====
import { faunaMotion } from '../../actors/animal-rig';
import { updateFaunaClip } from '../../actors/glb-fauna';
import { hasPackHorse, packHorseAt, type TieSpot } from '@shared/world/pack-horses.ts';
import { HITCH, rails, railSlot } from '@shared/world/horse-hitch.ts';
import { v1TravellerPlans } from '@shared/world/travellers.ts'; // W107 V1-WAYFARERS
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import type { TravellerPlan } from '@shared/world/travellers.ts';
import { animationGround } from '../../actors/grounding';
import { v1WoodVisitorPlans, visitorAway, visitorGiant, visitorHasKid, visitorKidAt, type KidPose } from './v1-wood-visitors'; // W138 (W142: their children)

/** WQ4 A4: the traveller you are talking to turns to you (only while standing) until this clock (performance.now ms). */
export const travellerFace: { id: string | null; until: number } = { id: null, until: 0 };

/** W109: this world's traveller plans and the context their talk reads — v2 roads, or the v1 footpath wayfarers. */
let v1Pl: { key: string; c: HeightContext; plans: TravellerPlan[] } | null = null;
export function travelPlansOf(game: Game): { c: HeightContext; plans: TravellerPlan[]; v1: boolean } | null {
  const c2 = roadsideCtx(game);
  if (c2) return { c: c2, plans: travellerPlans(c2), v1: false };
  const st = game.state;
  if (st.worldV === 2 || /[?&]wayfarers=0/.test(globalThis.location?.search ?? '')) return null;
  const key = `${st.seed}|${st.mapId}|${(st.villages ?? []).map((v) => v.id).join()}`;
  if (v1Pl?.key !== key) {
    const c = createHeightContext(st.seed, st.mapId, 1);
    v1Pl = { key, c, plans: v1TravellerPlans(c, st.seed, (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }))) };
  }
  return { c: v1Pl.c, plans: v1Pl.plans, v1: true };
}

/** Figures are drawn within this distance of the player (m). */
export const TRAVELLER_DRAW_M = 140;

export class TravellerView {
  readonly group = new THREE.Group();
  readonly stats: {
    plans: number;
    shown: number;
    /** WQ4 A9: lanterns lit (night) and travellers looking at a passing one, among the drawn figures. */
    lit?: number;
    passing?: number;
    /** W5b: pack horses drawn, and how many of them stand tied at a rail. */
    horses?: number;
    tied?: number;
    poses: TravellerPose[];
    /** W107: these are the v1 footpath wayfarers. */
    v1?: boolean;
    /** W138: of the plans, the wood visitors (ids wv:…), and how many of them are out (not at home) / drawn. */
    visitors?: number;
    visitorsOut?: number;
    visitorsShown?: number;
    /** W142: the visitors' children (how many visitors bring one, how many are drawn now) and their poses. */
    kids?: number;
    kidsShown?: number;
    kidPoses?: KidPose[];
    kidOf?: string[];
    /** QA / e2e: a world time when traveller i is stopped with this clip at a sight ('rs:') or a village. */
    when?: (i: number, clip: TravellerClip, at?: string) => number | null;
  } = { plans: 0, shown: 0, poses: [] };
  private plans: ReturnType<typeof travellerPlans> = [];
  private figs = new Map<string, THREE.Group>();
  private packs = new Map<string, THREE.Group>();
  private pack = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 1 });
  private roll = new THREE.MeshStandardMaterial({ color: 0x4f6b4a, roughness: 1 });
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 });
  // WQ4 A9: a lantern on the staff after dusk — emissive only (no extra light: no GPU cost on the phone)
  private glow = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb340, emissiveIntensity: 3, roughness: 0.4 });
  private iron = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.7, metalness: 0.4 });

  update(game: Game, dt: number): void {
    const c = roadsideCtx(game);
    // W107: the family's v1 world — wayfarers on the W106 footpaths (?wayfarers=0 off)
    const v1 = !c && game.state.worldV !== 2 && !this.noV1;
    const plans = c ? travellerPlans(c) : v1 ? this.v1Plans(game) : [];
    this.stats.v1 = v1;
    this.stats.plans = plans.length;
    this.plans = plans;
    this.stats.when ??= (i, clip, at) => (this.plans[i] ? travellerWhen(this.plans[i]!, clip, at) : null);
    const t = game.state.simTime ?? 0;
    const p = game.state.player.position;
    const poses = plans.map((q) => travellerAt(q, t));
    this.stats.poses = poses;
    const keep = new Set<string>();
    const partners = travellerPartners(poses);
    const night = villagerScene().night;
    let lit = 0, passing = 0;
    let vOut = 0, vShown = 0;
    for (const [i, pose] of poses.entries()) {
      const visitor = pose.id.startsWith('wv:'); // W138
      if (visitor && visitorAway(pose.at)) continue; // at home in the village: not drawn
      if (visitor) vOut++;
      if (Math.hypot(pose.x - p.x, pose.z - p.z) > TRAVELLER_DRAW_M) continue;
      if (visitor) vShown++;
      keep.add(pose.id);
      const plan = plans[i]!;
      let m = this.figs.get(pose.id);
      const fresh = !m;
      if (!m) {
        m = createVillager({ id: pose.id, palette: plan.palette, gender: plan.gender, role: plan.elder ? 'elder' : 'adult', profession: 'villager', x: pose.x, y: 0, z: pose.z } as unknown as NpcState);
        this.dress(m);
        (m.userData.rigBatch as RigBatch | undefined)?.dispose(); // W10: rebake with the bundle, staff and lantern
        batchRig(m);
        m.name = pose.id;
        this.figs.set(pose.id, m);
        this.group.add(m);
      }
      m.position.set(pose.x, (v1 ? (animationGround()?.heightAt(pose.x, pose.z) ?? game.heightAt(pose.x, pose.z)) : game.heightAt(pose.x, pose.z)) + pose.lift, pose.z); // W107: v1 on the drawn ground
      const faceMe = travellerFace.id === pose.id && performance.now() < travellerFace.until && pose.clip === 'idle';
      const yaw = faceMe ? Math.atan2(p.x - pose.x, p.z - pose.z) : pose.yaw;
      m.rotation.y = fresh ? yaw : turnToward(m.rotation.y, yaw, dt);
      const poser = m.userData.poser as Poser | undefined;
      if (poser) {
        poser.setAnim(pose.clip);
        poser.update(Math.min(dt, 0.1));
        // A9: a traveller passing another looks at them (and, standing or sitting, waves) instead of at you
        const other = partners[i];
        if (other) passing++;
        npcLife(m, { x: pose.x, z: pose.z, yaw: pose.yaw, role: plan.elder ? 'elder' : 'adult', profession: 'villager', anim: pose.clip } as never, pose.clip, dt, other ? { x: other.x, z: other.z } : (visitorGiant(pose.at) ?? p)); // W138: a visitor looks at the old tree
      }
      const staff = m.getObjectByName('trav-staff');
      if (staff) staff.visible = pose.clip !== 'sit';
      const lamp = m.getObjectByName('trav-lantern');
      if (lamp) {
        lamp.visible = night && pose.clip !== 'sit';
        if (lamp.visible) lit++;
      }
    }
    if (v1) this.drawKids(game, plans, t, dt, keep); // W142
    for (const [id, m] of this.figs) {
      if (keep.has(id)) continue;
      this.group.remove(m);
      this.figs.delete(id);
    }
    this.stats.shown = this.figs.size;
    this.stats.visitorsOut = vOut;
    this.stats.visitorsShown = vShown;
    this.updatePacks(game, v1 ? [] : plans, t, dt); // W107: no pack horses on the narrow v1 footpaths
    this.stats.lit = lit;
    this.stats.passing = passing;
  }

  /** W142: the wood visitors' children — the child villager figure (no bundle or staff), a step behind the parent. */
  private drawKids(game: Game, plans: readonly TravellerPlan[], t: number, dt: number, keep: Set<string>): void {
    const p = game.state.player.position;
    let kids = 0, shown = 0;
    const poses: KidPose[] = [], kidOf: string[] = [];
    for (const plan of plans) {
      if (!visitorHasKid(plan)) continue;
      kids++;
      kidOf.push(plan.id);
      const k = visitorKidAt(plan, t);
      if (!k) continue;
      poses.push(k);
      if (Math.hypot(k.x - p.x, k.z - p.z) > TRAVELLER_DRAW_M) continue;
      shown++;
      keep.add(k.id);
      let m = this.figs.get(k.id);
      const fresh = !m;
      if (!m) {
        const r = (plan.palette * 7 + 3) % 64;
        m = createVillager({ id: k.id, palette: r, gender: plan.palette % 2 ? 'f' : 'm', role: 'child', profession: 'child', x: k.x, y: 0, z: k.z } as unknown as NpcState);
        batchRig(m);
        m.name = k.id;
        this.figs.set(k.id, m);
        this.group.add(m);
      }
      m.position.set(k.x, (animationGround()?.heightAt(k.x, k.z) ?? game.heightAt(k.x, k.z)) + k.lift, k.z);
      m.rotation.y = fresh ? k.yaw : turnToward(m.rotation.y, k.yaw, dt);
      const poser = m.userData.poser as Poser | undefined;
      if (poser) {
        poser.setAnim(k.clip);
        poser.update(Math.min(dt, 0.1));
        npcLife(m, { x: k.x, z: k.z, yaw: k.yaw, role: 'child', profession: 'child', anim: k.clip } as never, k.clip, dt, visitorGiant(k.at) ?? p);
      }
    }
    this.stats.kids = kids;
    this.stats.kidsShown = shown;
    this.stats.kidPoses = poses;
    this.stats.kidOf = kidOf;
  }

  private noV1 = /[?&]wayfarers=0/.test(globalThis.location?.search ?? '');
  private v1Key = '';
  private v1Cache: ReturnType<typeof travellerPlans> = [];
  /** W107: the v1 wayfarers' plans (re-made when the seed, map or villages change). */
  private v1Plans(game: Game): ReturnType<typeof travellerPlans> {
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${(st.villages ?? []).map((v) => v.id).join()}`;
    if (key !== this.v1Key) {
      this.v1Key = key;
      this.v1Cache = v1TravellerPlans(createHeightContext(st.seed, st.mapId, 1), st.seed, (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius })));
    }
    const wv = v1WoodVisitorPlans(st); // W138: + a visitor on each wood trail (memoised; same array until the trails change)
    this.stats.visitors = wv.length;
    if (!wv.length) return this.v1Cache;
    if (this.v1Join.a !== this.v1Cache || this.v1Join.b !== wv) this.v1Join = { a: this.v1Cache, b: wv, all: [...this.v1Cache, ...wv] };
    return this.v1Join.all;
  }
  private v1Join: { a: unknown; b: unknown; all: ReturnType<typeof travellerPlans> } = { a: null, b: null, all: [] };

  /** W5b: the pack horses of the drawn travellers, on the same clock; tied at the village rail during the rest. */
  private updatePacks(game: Game, plans: ReturnType<typeof travellerPlans>, t: number, dt: number): void {
    const st = game.state;
    const p = st.player.position;
    const tieAt = (vid: string): TieSpot | null => {
      const r = rails(st).find((q) => q.id === `rail:${vid}`);
      return r ? railSlot(r, HITCH.slots - 1) : null; // the far end of the rail: family horses fill it from the other
    };
    const keep = new Set<string>();
    let tied = 0;
    for (const [i, plan] of plans.entries()) {
      if (!hasPackHorse(plan, i)) continue;
      const h = packHorseAt(plan, t, tieAt);
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d > TRAVELLER_DRAW_M) continue;
      keep.add(h.id);
      let m = this.packs.get(h.id);
      const fresh = !m;
      if (!m) {
        m = createHorseMesh();
        mountHorseAnatomyDefault(m); // ==== LEAD ==== ChatGPT anatomical horse (bay)
        batchRig(m); // W10: one pack horse ~34 draw calls → 2
        m.name = h.id;
        this.packs.set(h.id, m);
        this.group.add(m);
      }
      const prevYaw = (m.userData.packYaw as number | undefined) ?? h.yaw;
      const yaw = fresh ? h.yaw : turnToward(prevYaw, h.yaw, dt);
      m.userData.packYaw = yaw;
      const motion = faunaMotion(m, 'horse');
      motion.update({ x: h.x, y: game.heightAt(h.x, h.z), z: h.z, yaw }, Math.min(dt, 0.1), d);
      updateFaunaClip(m, 'horse', motion.movementSpeed, Math.min(dt, 0.1), false);
      if (h.tied) tied++;
    }
    for (const [id, m] of this.packs) {
      if (keep.has(id)) continue;
      this.group.remove(m);
      this.packs.delete(id);
    }
    this.stats.horses = this.packs.size;
    this.stats.tied = tied;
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
    const lamp = new THREE.Group();
    lamp.name = 'trav-lantern';
    // an open lantern: iron cap and base, the flame between them, a hook up to the staff head
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.06, 6), this.iron);
    cap.position.y = 0.1;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 6), this.iron);
    base.position.y = -0.08;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), this.glow);
    flame.scale.y = 1.3;
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 4), this.iron);
    hook.position.y = 0.17;
    lamp.add(hook, cap, flame, base);
    lamp.position.set(0.32, 1.5, 0.3);
    lamp.visible = false;
    m.add(lamp);
    staff.position.set(0.32, 0.8, 0.18);
    m.add(staff);
  }
}
