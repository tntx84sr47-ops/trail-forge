/**
 * T-5 stage 4: G6 village life as visual-only extras. The sim villagers (state.npcs, <=3 drawn) stay the real ones;
 * these extras stand on collision-free slots inside the nearest village and play the G6 job motions.
 * No sim state is read beyond village layout and none is written, extras cannot be talked to or hit.
 */
import { StableBudget, nearestKeep } from './actors/npc-budget'; // ==== LEAD ====
import * as THREE from 'three';
import type { NpcState } from '@shared/types.ts';
import { createNpcMesh } from './actors/fauna';
import type { Poser, RigJoints } from './actors/pose';
import { bindVillageLife, type VillageLife } from './g6/village-view';
import type { Activity, Motion, VillageId } from './g6/village-model';
import { G6_VILLAGE, TIER_DENSITY, lifePoints, nearestLifeVillage, type LifePoint } from './village-life-model';
import type { VillageState } from '@shared/villages/types.ts';

/** Opt-in light rig (T31B candidate, ?litevillagers=1). Structural type so main does not depend on the candidate files. */
export interface LiteActor {
  group: THREE.Group;
  pose(m: { torso: number; left: number; right: number; legL: number; legR: number; head: number }): void;
  dispose(): void;
}
export type LiteFactory = (seed: number, job: string, body: 'adult' | 'child' | 'elder') => LiteActor;

export interface VillageStageCtx {
  /** When set, extras use this rig (1 call each) instead of createNpcMesh (12 calls each). */
  lite?: LiteFactory;
  game: {
    state: { quality: string; batterySaver?: boolean; timeOfDay: number; player: { position: { x: number; z: number } }; villages: VillageState[]; resources?: readonly { x: number; z: number }[] };
    heightAt(x: number, z: number): number;
    waterLevel: number;
  };
  scene: THREE.Object3D;
  drawCalls?: () => number;
  /** Positional job sound (G6 village-* clips); the caller decides whether audio is allowed. */
  sound?: (id: string, x: number, y: number, z: number, gain: number) => void;
}

export interface VillageStage {
  update(dt: number): void;
  probe(): { sounds: number; village: string | null; shown: number; total: number; calls: number; sig: number; free: number; prev: number; lite: boolean; at: { x: number; z: number }[] };
  dispose(): void;
}

const TOOL_JOBS: ReadonlySet<Activity> = new Set(['chop', 'saw', 'forge', 'repair_cart', 'sweep', 'fish']);
const SACK_JOBS: ReadonlySet<Activity> = new Set(['carry', 'sort_goods', 'feed_horse', 'feed_chickens']);
/** Measured with renderer.info (SwiftShader, scene toggle): one NPC rig = 12 calls. G6 caps its own budget at 12 and assumes ~2-call actors,
 * so G6 is told 3 per actor (up to 4 pass) and the real budget below trims the shown set. */
const DECLARED_CALLS = 3;
const REAL_CALLS = 12;
const MAX_EXTRAS = 3;
/** Light rig: one SkinnedMesh, one material. Count measured with renderer.info, see docs/qa/G02-LITE-VILLAGERS.md. */
const LITE_CALLS = 1;
const LITE_MAX = 8;
const CALL_CEILING = 135;
/** LEAD: villagers always shown regardless of the ceiling (nearest first): real rig / lite rig. */
const REAL_MIN = 4;
const LITE_MIN = 8;

// ==== GROK begin ==== 0.3 s scale fade (no material changes: materials may be shared between villagers)
const FADE_SEC = 0.3;
const FADE_MIN = 0.01;
interface FadeState { bx: number; by: number; bz: number; k: number; on: boolean; out: boolean }
const fadeInit = (g: THREE.Object3D): FadeState => ({ bx: g.scale.x, by: g.scale.y, bz: g.scale.z, k: 0, on: false, out: false });
// ==== GROK end ====

const roleFor = (job: Activity): NpcState['role'] => (job === 'trade' ? 'trader' : job === 'feed_horse' || job === 'feed_chickens' ? 'rancher' : job === 'chase' ? 'child' : job === 'sit_fire' ? 'elder' : 'migrant');

export function createVillageStage(ctx: VillageStageCtx): VillageStage {
  const group = new THREE.Group();
  group.name = 'g6-village-life';
  ctx.scene.add(group);

  let current: string | null = null;
  let points: (LifePoint | null)[] = [];
  const views: ({ g: THREE.Object3D; shown: boolean; sig: () => number } & FadeState)[] = []; // GROK: FadeState
  let life: VillageLife | null = null;
  let lastCalls = 100;
  let probeCalls = 0;
  let sounds = 0;

  const hashSeed = (id: string, index: number): number => {
    let h = 2166136261;
    for (const c of `${id}:${index}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  const createLiteActor = (id: VillageId, job: Activity, index: number) => {
    const body = job === 'chase' ? 'child' : job === 'sit_fire' ? 'elder' : 'adult';
    const a = ctx.lite!(hashSeed(id, index), job, body);
    let last = 0;
    a.group.visible = false;
    group.add(a.group);
    const rec = { g: a.group as THREE.Object3D, shown: false, sig: () => last, ...fadeInit(a.group) };
    views.push(rec);
    const dead = !points[index];
    return {
      calls: LITE_CALLS,
      position(x: number, y: number, z: number, yaw: number) {
        a.group.position.set(x, y, z);
        a.group.rotation.y = yaw;
      },
      pose(p: Motion) {
        a.pose(p);
        last = p.right + p.torso;
      },
      visible(v: boolean) {
        rec.shown = v && !dead;
        a.group.visible = rec.shown;
      },
      dispose() {
        a.dispose();
      },
    };
  };

  const host = {
    createActor(id: VillageId, job: Activity, _prop: unknown, index: number) {
      if (ctx.lite) return createLiteActor(id, job, index);
      const n = { role: roleFor(job), mood: 'idle', gender: index % 2 ? 'f' : 'm', palette: index * 3 + 1 } as unknown as NpcState;
      const g = createNpcMesh(n);
      const poser = g.userData.poser as Poser;
      const j = (poser as unknown as { j: RigJoints }).j;
      const tool = g.userData.tool as THREE.Object3D;
      const sack = (g.userData.cargoMeshes as { sack: THREE.Object3D }).sack;
      tool.visible = TOOL_JOBS.has(job);
      sack.visible = SACK_JOBS.has(job);
      g.traverse((o) => ((o as THREE.Mesh).castShadow = false));
      g.visible = false;
      group.add(g);
      const rec = { g: g as THREE.Object3D, shown: false, sig: () => j.armR.shoulder.rotation.x + j.torso.rotation.x, ...fadeInit(g) };
      views.push(rec);
      const dead = !points[index];
      return {
        calls: DECLARED_CALLS,
        position(x: number, y: number, z: number, yaw: number) {
          g.position.set(x, y, z);
          g.rotation.y = yaw;
        },
        pose(p: Motion) {
          j.torso.rotation.x = p.torso;
          j.armL.shoulder.rotation.x = p.left;
          j.armR.shoulder.rotation.x = p.right;
          if (j.armL.elbow) j.armL.elbow.rotation.x = -Math.max(0, -p.left) * 0.35;
          if (j.armR.elbow) j.armR.elbow.rotation.x = -Math.max(0, -p.right) * 0.35;
          j.legL.hip.rotation.x = p.legL;
          j.legR.hip.rotation.x = p.legR;
          if (j.legL.knee) j.legL.knee.rotation.x = Math.max(0, -p.legL * 0.65);
          if (j.legR.knee) j.legR.knee.rotation.x = Math.max(0, -p.legR * 0.65);
          if (j.head) j.head.rotation.y = p.head;
        },
        visible(v: boolean) {
          rec.shown = v && !dead;
          g.visible = rec.shown;
        },
        dispose() {
          group.remove(g);
          g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        },
      };
    },
    createMarket() {
      return { calls: 0, visible() {}, dispose() {} };
    },
    point(_id: VillageId, _job: Activity, index: number) {
      const p = points[index];
      return { x: p?.x ?? 0, y: 0, z: p?.z ?? 0, yaw: p?.yaw ?? 0 };
    },
    heightAt: (x: number, z: number) => ctx.game.heightAt(x, z),
    emitSound: (id: string, x: number, y: number, z: number, gain: number) => {
      sounds++;
      ctx.sound?.(id, x, y, z, gain);
    },
  };

  // ==== GROK begin ====
  const fpsOn = typeof location !== 'undefined' && new URLSearchParams(location.search).get('fps') === '1';
  let cShown = -1;
  let cTotal = -1;
  let cVillage: string | null = null;
  let cSet = false;
  const setCount = (shown: number, total: number, village: string | null): void => {
    if (!fpsOn || typeof window === 'undefined') return;
    if (cSet && shown === cShown && total === cTotal && village === cVillage) return;
    cShown = shown;
    cTotal = total;
    cVillage = village;
    cSet = true;
    (window as unknown as { __tfVillageCount?: unknown }).__tfVillageCount = { shown, total, village };
  };
  const clearCount = (): void => {
    if (!fpsOn || !cSet || typeof window === 'undefined') return;
    cSet = false;
    (window as unknown as { __tfVillageCount?: unknown }).__tfVillageCount = undefined;
  };
  // ==== GROK end ====
  let evalT = 0;
  const budget = new StableBudget(); // ==== LEAD ====
  const stop = () => {
    life?.stop();
    views.length = 0;
    budget.reset(); // ==== LEAD ====
    current = null;
    points = [];
  };

  return {
    update(dt) {
      const s = ctx.game.state;
      if (s.batterySaver) {
        if (current) stop();
        clearCount(); // ==== GROK ====
        return;
      }
      if ((evalT -= dt) <= 0) {
        evalT = 1;
        const p = s.player.position;
        const v = nearestLifeVillage(s.villages.map((x) => ({ id: x.id, center: x.center, radius: x.radius, buildings: x.buildings })), p.x, p.z, current);
        if (!v) {
          if (current) stop();
          clearCount(); // ==== GROK ====
        } else if (v.id !== current) {
          stop();
          const vs = s.villages.find((x) => x.id === v.id)!;
          current = v.id;
          points = lifePoints(v, ctx.game.heightAt, ctx.game.waterLevel, s.resources ?? []);
          life ??= bindVillageLife(host);
          life.startVillageLife(G6_VILLAGE[v.id]!, TIER_DENSITY[vs.tier] * (s.quality === 'low' ? 0.75 : 1));
        }
        lastCalls = ctx.drawCalls?.() ?? lastCalls;
      }
      if (!current || !life) return;
      const p = s.player.position;
      life.update(dt, s.timeOfDay, p, 0);
      const perActor = ctx.lite ? LITE_CALLS : REAL_CALLS;
      const allowed = Math.max(0, Math.min(ctx.lite ? LITE_MAX : MAX_EXTRAS, Math.floor((CALL_CEILING - Math.max(0, lastCalls - probeCalls)) / perActor)));
      // ==== LEAD begin ==== stable budget: no villager flicker (see actors/npc-budget.ts)
      // The 135-call ceiling dates from when a whole frame was ~100 calls; today it is 270+ so `allowed` was 0 and villages stood empty,
      // with villagers popping in only when the camera looked at the sky. The nearest few are ALWAYS shown (cost: ~12 calls each, 1 for the lite rig).
      const keepN = budget.step(Math.max(allowed, ctx.lite ? LITE_MIN : REAL_MIN), dt);
      const shownViews = views.filter((v) => v.shown);
      const keep = nearestKeep(shownViews.map((v) => ({ x: v.g.position.x, z: v.g.position.z })), p.x, p.z, keepN);
      let n = 0;
      shownViews.forEach((v, i) => {
        if (keep.has(i)) {
          n++;
        } else {
          v.shown = false;
          v.g.visible = false;
        }
      });
      // ==== LEAD end ====
      // ==== GROK begin ==== fade resolve: rec.shown/g.visible stay true while a villager fades out, false only once hidden
      for (let i = 0; i < views.length; i++) {
        const v = views[i]!;
        if (v.shown) {
          if (!v.on) {
            v.on = true;
            v.k = FADE_MIN;
          }
          v.out = false;
        } else if (v.on) {
          v.out = true;
        }
        if (!v.on) continue;
        if (v.out) {
          v.k -= dt / FADE_SEC;
          if (v.k <= 0) {
            v.on = false;
            v.out = false;
            v.k = 0;
            v.shown = false;
            v.g.visible = false;
            v.g.scale.set(v.bx, v.by, v.bz);
            continue;
          }
          v.shown = true;
          v.g.visible = true;
        } else if (v.k < 1) {
          v.k = Math.min(1, v.k + dt / FADE_SEC);
        }
        const r = 1 - v.k;
        const e = Math.max(FADE_MIN, 1 - r * r); // ease-out
        v.g.scale.set(v.bx * e, v.by * e, v.bz * e);
      }
      // ==== GROK end ====
      probeCalls = n * perActor;
      setCount(n, views.length, current); // ==== GROK ====
    },
    probe() {
      return { sounds, village: current, shown: views.filter((v) => v.shown).length, total: views.length, calls: probeCalls, at: views.filter((v) => v.shown).map((v) => ({ x: v.g.position.x, z: v.g.position.z })), free: points.filter(Boolean).length, prev: lastCalls, sig: views.reduce((a, v) => a + (v.shown ? v.sig() : 0), 0), lite: !!ctx.lite };
    },
    dispose() {
      stop();
      ctx.scene.remove(group);
    },
  };
}
