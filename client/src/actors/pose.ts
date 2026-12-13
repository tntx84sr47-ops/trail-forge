import { applyCinematicAccent, cinematicOwnsSpeech, cinematicArmBase, CinematicArmResidue } from '../g6/cinematic-performance.ts'; // ==== L2 review ====
import { questWho } from './npc-speaker'; // ==== LEAD ==== the speaker nods
import { NpcPerformanceVisual } from '../render/gfx/npc-performance-visual.ts'; // ==== LEAD ==== ChatGPT idle/talk performance
import { HumanGaitPerformance } from '../render/gfx/human-gait-performance.ts'; // ==== LEAD ==== ChatGPT walk/run trunk counter-rotation and slope lean
import type { NpcArtRecipe } from '../render/gfx/npc-art-recipes.ts';
let personaN = 0; // ==== LEAD ==== a distinct phase per rig
export const personaStats = { rigs: 0, frames: 0, speaking: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfPersona?: unknown }).__tfPersona = personaStats;
import * as THREE from 'three';
import { Grounding, isGait, animationGround } from './grounding';
import { PoseGate } from './animal-motion';
import { CharacterMotion } from './character-motion';
import { riderHands, riderSeat } from './horse-gait';
import type { MotionEvent } from './action-motion';
import { craftPose, fellPose, FELL_SEC, flashFor, mealFor, mealPose, mealTool, MEAL_SEC, type MealKind, gatherPose, gatherTool, isFelled, isGatherKind, type CraftFlash, type CraftStyle, type GatherKind } from './craft-motion'; // ==== ITEMS ==== OD-2c

/**
 * Joint-driven humanoid animation shared by the hero, Jacqueline, Adam and villagers.
 * Every rig exposes the same pivots (hip -> knee -> foot, shoulder -> elbow); poses are
 * computed as target joint angles and eased in, so changing animation blends (~0.15 s)
 * instead of snapping. Stride rate follows the real ground speed, so feet do not skate.
 */
export interface ArmJoints {
  shoulder: THREE.Object3D;
  elbow?: THREE.Object3D;
}
export interface LegJoints {
  hip: THREE.Object3D;
  knee?: THREE.Object3D;
  foot?: THREE.Object3D;
}
export interface RigJoints {
  /** Whole-body offset (crouch, riding) */
  body: THREE.Object3D;
  /** Upper body pivot at the hips */
  torso: THREE.Object3D;
  torsoY: number;
  head?: THREE.Object3D;
  armL: ArmJoints;
  armR: ArmJoints;
  legL: LegJoints;
  legR: LegJoints;
}

const KEYS = [
  'bodyY', 'torsoY', 'torsoRX', 'torsoRY', 'torsoRZ', 'headRX', 'headRY',
  'sLx', 'sLy', 'sLz', 'sRx', 'sRy', 'sRz', 'eLx', 'eRx',
  'hLx', 'hLz', 'hRx', 'hRz', 'kLx', 'kRx', 'fLx', 'fRx',
] as const;
type Key = (typeof KEYS)[number];
export type PoseVec = Record<Key, number>;

const blank = (): PoseVec => Object.fromEntries(KEYS.map((k) => [k, 0])) as PoseVec;

export const WORK_ANIMS = ['work', 'build', 'chop', 'mine', 'swing_axe', 'swing_pick', 'use_tool', 'help', 'fight', 'carry', 'talk', 'harvest', 'craft'];

export class Poser {
  anim = 'idle';
  phase = 0;
  speed = 0;
  /** Seconds the current pose has been playing */
  t = 0;
  private readonly grounding: Grounding;
  private readonly poseGate = new PoseGate();
  private readonly motion: CharacterMotion;
  private cur = blank();
  private tgt = blank();
  private last = new THREE.Vector3();
  private haveLast = false;
  private carry = false;
  private seed = Math.random() * 6.28;

  private j: RigJoints;
  private root: THREE.Object3D;
  private opts: { stride?: number; idle?: 'relaxed' | 'crossed'; stiffKneeL?: boolean; persona?: NpcArtRecipe['posture']; speakKey?: string };
  private gaitPerf?: HumanGaitPerformance; // ==== LEAD ====
  private gaitPrev = { y: 0, yaw: 0, speed: 0, have: false }; // ==== LEAD ====
  private cinematicArm?: CinematicArmResidue;
  private perf?: NpcPerformanceVisual; // ==== LEAD ==== ChatGPT idle/talk performance layer (breath, lean, sway)

  constructor(j: RigJoints, root: THREE.Object3D, opts: { stride?: number; idle?: 'relaxed' | 'crossed'; stiffKneeL?: boolean; persona?: NpcArtRecipe['posture']; speakKey?: string } = {}) {
    this.j = j;
    this.root = root;
    this.opts = opts;
    this.grounding = new Grounding(j, root);
    this.motion = new CharacterMotion(j, root, opts.stride === 3 ? 'toddler' : opts.stiffKneeL ? 'child' : 'adult');
    if (opts.persona && !/[?&]perf=0/.test(typeof location === 'undefined' ? '' : location.search)) { this.perf = new NpcPerformanceVisual(`${opts.persona}${++personaN}`, opts.persona); this.gaitPerf = new HumanGaitPerformance(); personaStats.rigs++; } // ==== LEAD ====
  }

  impact(ev: MotionEvent, tool?: string | null) { const fl = flashFor(ev as never); if (fl) { this.flash = fl; this.flashT = 0; return; } if (isFelled(ev as never)) { this.fellT = 0; return; } const ml = mealFor(ev); if (ml) { this.meal = ml; this.mealT = 0; return; } if (this.gatherKind && ev.type === 'gatherHit') return; if (this.craftStyle && ev.type === 'craftHit') return; this.motion.event(ev, tool); } // ==== ITEMS ==== OD-2c: styled craft owns its strokes; repair / refit gesture
  setWork(t: number, cycle: number, craft: number) { this.workT = t; this.workCycle = cycle; this.motion.work(this.gatherKind || this.fellT >= 0 ? -1 : t, cycle, this.craftStyle ? -1 : craft); }
  // ==== ITEMS begin ==== OD-2c: per-recipe craft pose (forge / sew / carve / twist / cook / grind / scrape / build)
  private craftStyle: CraftStyle | null = null;
  private craftProg = 0;
  private craftDur = 0;
  setCraft(style: CraftStyle | null, progress = 0, duration = 0) { this.craftStyle = style; this.craftProg = progress; this.craftDur = duration; }
  /** OD-2c stage 2: the repair / refit gesture playing (null when none); the rig shows `flashTool()` while it plays. */
  private flash: CraftFlash | null = null;
  private flashT = 0;
  flashTool(): string | null | undefined { return this.meal ? mealTool(this.meal) : this.flash ? this.flash.tool : this.gatherKind && this.workT >= 0 ? gatherTool(this.gatherKind) : undefined; }
  /** OD-2c stage 3: what is being gathered (fiber / scrap / carcass get their own pose; trees and stone keep theirs). */
  private gatherKind: GatherKind | null = null;
  /** OD-2c stage 4: seconds since a tree fell (-1 = not playing). */
  private fellT = -1;
  /** OD-2c stage 5: eating / drinking with the prop in hand. */
  private meal: MealKind | null = null;
  private mealT = 0;
  private workT = -1;
  private workCycle = 1;
  setGather(kind: string | null | undefined) { this.gatherKind = isGatherKind(kind) ? kind : null; }
  // ==== ITEMS end ====

  /** Presentation rest calibration; preserve the current animated Y offset. Returns previous base. (H10 selective) */
  setTorsoRestY(y: number): number {
    if (!Number.isFinite(y)) throw new Error('invalid torso rest Y');
    const old = this.j.torsoY;
    this.j.torso.position.y += y - old;
    this.j.torsoY = y;
    return old;
  }

  setCarried(on: boolean) {
    this.carry = on;
  }

  setAnim(name: string) {
    if (name === this.anim) return;
    this.anim = name;
    this.t = 0;
  }

  update(dt: number) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    if (this.flash && (this.flashT += dt) >= this.flash.dur) this.flash = null; // ==== ITEMS ==== OD-2c
    if (this.fellT >= 0 && (this.fellT += dt) >= FELL_SEC) this.fellT = -1; // ==== ITEMS ==== OD-2c felled
    if (this.meal && (this.mealT += dt) >= MEAL_SEC) this.meal = null; // ==== ITEMS ==== OD-2c eat / drink
    const p = this.root.position;
    if (this.haveLast && dt > 0) {
      const v = Math.hypot(p.x - this.last.x, p.z - this.last.z) / dt;
      const inst = v > 14 ? this.speed : v;
      this.speed += (inst - this.speed) * Math.min(1, dt * 10);
    }
    this.last.copy(p);
    this.haveLast = true;
    const a = this.anim;
    const gait = a === 'walk' || a === 'run' || a === 'sprint' || a === 'carry';
    const fallback = a === 'sprint' ? 11 : a === 'run' ? 8.5 : a === 'walk' || a === 'carry' ? 5.5 : 0;
    const stride = this.opts.stride ?? 2.4;
    const rate = gait
      ? this.speed > 0.4
        ? Math.min(13, Math.max(3.5, this.speed * stride))
        : fallback
      : a.startsWith('swing') || a === 'use_tool' || a === 'work' || a === 'build' || a === 'hammer' || a === 'fight' || a === 'help'
        ? 7
        : a === 'craft'
          ? (Math.PI * 2) / 0.6 // one stroke per craftHit event (0.6 s)
          : a === 'swim' || a === 'harvest'
            ? 4.5
            : 1.6;
    this.phase = this.grounding.advance(this.phase, dt, this.speed, a) + (isGait(a) ? 0 : dt * rate);
    const focus = animationGround()?.focus;
    const poseDt = this.poseGate.tick(dt, focus ? Math.hypot(p.x-focus.x,p.z-focus.z) : 0);
    if (!poseDt) return;
    dt = poseDt;
    this.compute(a);
    if (!this.carry) this.grounding.targets(this.tgt, this.phase, this.speed, a);
    if (this.gaitPerf) { // ==== LEAD begin: after Grounding.targets, before CharacterMotion.update (render-only) ====
      const g = this.gaitPrev, yaw = this.root.rotation.y;
      const dy = g.have ? p.y - g.y : 0, hor = Math.max(0.001, this.speed * dt);
      let dYaw = g.have ? yaw - g.yaw : 0;
      dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
      this.gaitPerf.update(this.tgt, { dt, speed: this.speed, phase: this.phase, grade: g.have ? dy / hor : 0, turnRate: dt > 0 ? dYaw / dt : 0, acceleration: dt > 0 ? (this.speed - g.speed) / dt : 0, anim: a, actionActive: !!(this.carry || this.meal || this.fellT >= 0 || this.flash || this.workT >= 0) });
      g.y = p.y; g.yaw = yaw; g.speed = this.speed; g.have = true;
    } // ==== LEAD end ====
    const contact = !this.carry && this.motion.update(this.tgt, a, this.phase, this.speed, dt);
    if (this.opts.stiffKneeL) {
      this.tgt.kLx *= 0.3;
      this.tgt.fLx *= 0.2;
    }
    let armBase: number[] | undefined;
    if (this.perf) { // ==== LEAD ==== additive, idle/talk only; L2 authored accents use the same target pose
      personaStats.frames++;
      const speaking = !cinematicOwnsSpeech() && !!this.opts.speakKey && questWho() === this.opts.speakKey;
      if (speaking) personaStats.speaking++;
      this.perf.apply(this.tgt, dt, a, speaking, !!(this.meal || this.fellT >= 0 || this.flash));
      const blocked = !!(contact || this.carry || this.meal || this.fellT >= 0 || this.flash || this.workT >= 0 || this.craftStyle || this.motion.freeFeet || this.speed > .15);
      armBase = cinematicArmBase(this.tgt, this.opts.speakKey, a, blocked, this.root);
      if (applyCinematicAccent(this.tgt, this.opts.speakKey, a, blocked, this.root, this.root.rotation.y)) personaStats.speaking++;
    }
    const k = 1 - Math.exp(-dt / 0.06);
    for (const key of KEYS) this.cur[key] += (this.tgt[key] - this.cur[key]) * k;
    if (contact) { this.cur.sRx = this.tgt.sRx; this.cur.eRx = this.tgt.eRx; this.cur.sLx = this.tgt.sLx; this.cur.eLx = this.tgt.eLx; }
    if (armBase || this.cinematicArm) {
      (this.cinematicArm ??= new CinematicArmResidue()).step(this.cur, this.tgt, armBase, k, !!contact);
    }
    this.apply();
    if (!this.carry && !this.motion.freeFeet) this.grounding.apply(this.phase, this.speed, a, dt, this.opts.stiffKneeL);
  }

  private compute(a: string) {
    const T = this.tgt;
    for (const k of KEYS) T[k] = 0;
    const ph = this.phase;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const breath = Math.sin(this.t * 2 + this.seed) * 0.006;
    const idleArms = () => {
      if (this.opts.idle === 'crossed' && a === 'idle') {
        T.sLx = -0.55;
        T.sLz = 0.3;
        T.eLx = -1.9;
        T.sRx = -0.7;
        T.sRz = -0.35;
        T.sRy = -0.3;
        T.eRx = -2.0;
        return;
      }
      T.sLz = 0.08;
      T.sRz = -0.08;
      T.eLx = -0.15;
      T.eRx = -0.15;
    };
    if (this.meal && !this.carry && (a === 'idle' || a === 'interact' || a === 'talk' || a === 'walk')) {
      mealPose(T, this.meal, this.mealT); // ==== ITEMS ==== OD-2c eat / drink
      if (a === 'walk') { const sw = Math.sin(this.phase) * 0.5; T.hLx = sw; T.hRx = -sw; T.kLx = Math.max(0, -Math.cos(this.phase - 0.6)) * 0.8; T.kRx = Math.max(0, Math.cos(this.phase - 0.6)) * 0.8; }
    } else if (this.fellT >= 0 && !this.carry && (a === 'idle' || a === 'swing_axe' || a === 'chop')) {
      fellPose(T, this.fellT); // ==== ITEMS ==== OD-2c a tree falls
    } else if (this.gatherKind && this.workT >= 0 && !this.carry && (a === 'use_tool' || a === 'harvest' || a === 'swing_axe' || a === 'chop' || a === 'swing_pick' || a === 'mine')) {
      gatherPose(T, this.gatherKind, this.workT, this.workCycle); // ==== ITEMS ==== OD-2c gather by resource
    } else if (this.flash && !this.carry && (a === 'idle' || a === 'interact' || a === 'talk')) {
      craftPose(T, this.flash.style, this.flashT, this.flash.dur, this.t); // ==== ITEMS ==== OD-2c repair / refit gesture
    } else if (this.carry) {
      const w = Math.sin(this.t * 3.1);
      T.hLx = -0.55 + w * 0.08;
      T.hRx = -0.55 - w * 0.08;
      T.hLz = 0.2;
      T.hRz = -0.2;
      T.kLx = 0.35;
      T.kRx = 0.35;
      T.sLx = -2.5;
      T.sRx = -2.5;
      T.sLz = 0.3;
      T.sRz = -0.3;
      T.eLx = -0.9;
      T.eRx = -0.9;
      T.headRY = Math.sin(this.t * 0.9) * 0.2;
    } else if (a === 'idle' || a === 'interact' || a === 'wave' || a === 'talk') {
      T.torsoY = breath;
      idleArms();
      T.headRY = Math.sin(this.t * 0.7 + this.seed) * 0.12;
      T.torsoRX = 0.01 + Math.sin(this.t * 1.6 + this.seed) * 0.012;
      if (a === 'interact') {
        T.sRx = -1.0 + Math.sin(this.t * 9) * 0.1;
        T.eRx = -0.9;
      }
      if (a === 'wave') {
        T.sRx = -0.4;
        T.sRz = -2.3;
        T.eRx = -0.5 + Math.sin(this.t * 9) * 0.5;
      }
      if (a === 'talk') {
        T.sRx = -0.6 + Math.sin(this.t * 3) * 0.25;
        T.sRz = -0.3;
        T.eRx = -1.0 + Math.sin(this.t * 4) * 0.2;
        T.sLx = -0.25 + Math.sin(this.t * 2.3 + 1) * 0.15;
        T.eLx = -0.7;
        T.headRX = Math.sin(this.t * 3.1) * 0.06;
      }
    } else if (a === 'jump' || a === 'fall') {
      const up = a === 'jump';
      T.hLx = up ? -0.5 : 0.35;
      T.hRx = up ? -0.2 : 0.5;
      T.kLx = up ? 0.9 : 0.4;
      T.kRx = up ? 0.4 : 0.6;
      T.sLx = -0.8;
      T.sRx = -0.8;
      T.sLz = 0.6;
      T.sRz = -0.6;
      T.eLx = -0.3;
      T.eRx = -0.3;
      T.torsoRX = up ? 0.1 : -0.05;
    } else if (a === 'aim_dart') {
      T.sRx = -1.45;
      T.sLx = -1.3;
      T.sLy = 0.4;
      T.eLx = -0.5;
      T.eRx = -0.1;
      T.torsoRY = -0.25;
      T.headRY = 0.2;
      T.hLx = 0.1;
      T.hRx = -0.25;
    } else if (a === 'throw_lasso' || a === 'throw_net') {
      const w = Math.sin(this.t * 7);
      T.sRx = -2.0 + w * 0.9;
      T.eRx = -0.5 - Math.max(0, w) * 0.6;
      T.sLx = -0.6;
      T.torsoRY = w * 0.3;
      T.hLx = -0.15;
      T.hRx = 0.2;
    } else if (a === 'swing_axe' || a === 'chop' || a === 'work' || a === 'build' || a === 'fight' || a === 'help') {
      // overhead chop: wind-up (arms up, lean back), strike (arms down, lean in), knees absorb
      const w = Math.sin(ph);
      const strike = Math.max(0, -w);
      T.sRx = -2.5 + strike * 2.1;
      T.sLx = -2.3 + strike * 1.9;
      T.sLz = 0.12;
      T.sRz = -0.12;
      T.eRx = -0.5 - strike * 0.5;
      T.eLx = -0.5 - strike * 0.5;
      T.torsoRX = -0.18 + strike * 0.62;
      T.hLx = -0.25 - strike * 0.2;
      T.hRx = 0.25;
      T.kLx = 0.3 + strike * 0.3;
      T.kRx = 0.2;
      T.torsoY = -strike * 0.05;
      T.headRX = 0.12 - strike * 0.1;
      if (a === 'fight') {
        T.sLx = -0.9;
        T.eLx = -1.2;
        T.torsoRY = w * 0.35;
      }
    } else if (a === 'craft' && this.craftStyle) {
      craftPose(T, this.craftStyle, this.craftProg, this.craftDur, this.t); // ==== ITEMS ==== OD-2c
    } else if (a === 'craft') {
      // crafting on the knee: left hand holds the piece, right hand hammers it; body bobs with each stroke
      const w = Math.sin(ph);
      const strike = Math.max(0, -w);
      T.bodyY = -0.42;
      T.torsoRX = 0.42 + strike * 0.12;
      T.hLx = -1.45;
      T.kLx = 1.45;
      T.hRx = -0.05;
      T.kRx = 1.6;
      T.sLx = -1.0;
      T.eLx = -0.9;
      T.sLz = 0.1;
      T.sRx = -2.2 + strike * 1.6;
      T.eRx = -0.9 + strike * 0.5;
      T.sRz = -0.1;
      T.torsoRY = -0.12 + w * 0.05;
      T.headRX = 0.35;
    } else if (a === 'hammer') {
      const w = Math.sin(ph);
      const strike = Math.max(0, -w);
      T.sRx = -1.7 + strike * 1.0;
      T.eRx = -0.8 - strike * 0.3;
      T.sLx = -0.9;
      T.eLx = -1.2;
      T.torsoRX = 0.28 + strike * 0.15;
      T.hLx = -0.2;
      T.hRx = 0.15;
      T.kLx = 0.3;
      T.kRx = 0.25;
      T.headRX = 0.1;
    } else if (a === 'swing_pick' || a === 'mine') {
      // pick: big arc from behind-the-shoulder to ground, wide stance
      const w = Math.sin(ph);
      const strike = Math.max(0, -w);
      T.sRx = -2.1 + strike * 1.7;
      T.sLx = -1.9 + strike * 1.5;
      T.eRx = -0.7 - strike * 0.3;
      T.eLx = -0.7 - strike * 0.3;
      T.torsoRX = -0.1 + strike * 0.5;
      T.hLx = -0.3;
      T.hRx = 0.3;
      T.hLz = 0.12;
      T.hRz = -0.12;
      T.kLx = 0.35;
      T.kRx = 0.3;
      T.torsoRY = w * 0.12;
    } else if (a === 'use_tool' || a === 'harvest') {
      // gather: bend forward, pull with both hands
      const w = Math.sin(ph);
      T.torsoRX = 0.45 + w * 0.12;
      T.sRx = -1.2 + w * 0.5;
      T.sLx = -1.2 - w * 0.5;
      T.eRx = -0.6;
      T.eLx = -0.6;
      T.hLx = -0.4;
      T.hRx = -0.4;
      T.kLx = 0.5;
      T.kRx = 0.5;
      T.torsoY = -0.08;
      T.headRX = -0.25;
    } else if (a === 'carry') {
      T.sLx = -1.0;
      T.sRx = -1.0;
      T.eLx = -1.1;
      T.eRx = -1.1;
      T.sLz = 0.15;
      T.sRz = -0.15;
      T.hLx = s * 0.4 * Math.min(1, this.speed / 1.5);
      T.hRx = -T.hLx;
      T.kLx = Math.max(0, -s) * 0.5 * Math.min(1, this.speed / 1.5);
      T.kRx = Math.max(0, s) * 0.5 * Math.min(1, this.speed / 1.5);
      T.torsoRX = -0.08;
    } else if (a === 'crouch') {
      T.bodyY = -0.3;
      T.hLx = -1.0 + s * 0.15 * Math.min(1, this.speed);
      T.hRx = -1.0 - s * 0.15 * Math.min(1, this.speed);
      T.kLx = 1.5;
      T.kRx = 1.5;
      T.torsoRX = 0.3;
      T.sLx = -0.5;
      T.sRx = -0.5;
      T.eLx = -0.4;
      T.eRx = -0.4;
      T.headRX = -0.25;
    } else if (a === 'swim') {
      T.torsoRX = 1.2;
      T.torsoY = -0.25;
      T.hLx = s * 0.45;
      T.hRx = -s * 0.45;
      T.kLx = 0.2 + Math.max(0, s) * 0.3;
      T.kRx = 0.2 + Math.max(0, -s) * 0.3;
      T.sLx = -2.2 + s * 0.9;
      T.sRx = -2.2 - s * 0.9;
      T.eLx = -0.3;
      T.eRx = -0.3;
      T.headRX = -0.9;
    } else if (a === 'ride_horse') {
      T.bodyY = 0.5;
      T.hLx = -1.1;
      T.hRx = -1.1;
      T.hLz = -0.5;
      T.hRz = 0.5;
      T.kLx = 1.1;
      T.kRx = 1.1;
      T.torsoRX = 0.08;
      const seat = riderSeat();
      if (seat.live) {
        const hands = riderHands(seat.hands, seat.lead);
        T.hLx = -1.1 + seat.loin * 0.2;
        T.hRx = -1.1 + seat.loin * 0.2;
        T.sLx = -0.9 + hands.left;
        T.sRx = -0.9 + hands.right;
        T.eLx = -0.7 + hands.shoulder * 0.45;
        T.eRx = -0.7 + hands.shoulder * 0.45;
        T.torsoY = 0;
      } else {
        T.sLx = -0.9;
        T.sRx = -0.9;
        T.eLx = -0.7;
        T.eRx = -0.7;
        T.torsoY = Math.sin(this.t * 6) * 0.015;
      }
    } else if (a === 'sleep' || a === 'sit') {
      T.bodyY = -0.35;
      T.hLx = -1.45;
      T.hRx = -1.45;
      T.kLx = 1.45;
      T.kRx = 1.45;
      T.sLx = -0.3;
      T.sRx = -0.3;
      T.eLx = -1.0;
      T.eRx = -1.0;
      T.torsoRX = 0.1;
      T.torsoY = breath;
    } else {
      // walk / run / sprint, with a carried-load variant when a tool is shouldered
      const sp = a === 'walk' ? 0 : a === 'run' ? 1 : 2;
      const amp = [0.55, 0.85, 1.05][sp];
      const lean = [0.04, 0.16, 0.32][sp];
      T.hLx = s * amp;
      T.hRx = -s * amp;
      T.kLx = Math.max(0, -Math.cos(ph - 0.6)) * amp * 1.5 + 0.05;
      T.kRx = Math.max(0, Math.cos(ph - 0.6)) * amp * 1.5 + 0.05;
      T.fLx = T.hLx * 0.35;
      T.fRx = T.hRx * 0.35;
      T.sLx = -s * amp * 0.95;
      T.sRx = s * amp * 0.95;
      T.sLz = 0.07;
      T.sRz = -0.07;
      const bend = [-0.25, -0.85, -1.15][sp];
      T.eLx = bend - Math.max(0, s) * 0.15;
      T.eRx = bend - Math.max(0, -s) * 0.15;
      T.torsoRX = lean;
      T.torsoRY = -s * (0.08 + sp * 0.04);
      T.torsoRZ = c * 0.025;
      T.headRY = s * 0.05;
      T.bodyY = Math.abs(c) * (0.02 + sp * 0.018);
    }
  }

  private apply() {
    const C = this.cur;
    const j = this.j;
    j.body.position.y = C.bodyY;
    j.torso.position.y = j.torsoY + C.torsoY;
    j.torso.rotation.set(C.torsoRX, C.torsoRY, C.torsoRZ);
    j.head?.rotation.set(C.headRX, C.headRY, 0);
    j.armL.shoulder.rotation.set(C.sLx, C.sLy, C.sLz);
    j.armR.shoulder.rotation.set(C.sRx, C.sRy, C.sRz);
    if (j.armL.elbow) j.armL.elbow.rotation.x = C.eLx;
    if (j.armR.elbow) j.armR.elbow.rotation.x = C.eRx;
    j.legL.hip.rotation.set(C.hLx, 0, C.hLz);
    j.legR.hip.rotation.set(C.hRx, 0, C.hRz);
    if (j.legL.knee) j.legL.knee.rotation.x = C.kLx;
    if (j.legR.knee) j.legR.knee.rotation.x = C.kRx;
    if (j.legL.foot) j.legL.foot.rotation.x = C.fLx;
    if (j.legR.foot) j.legR.foot.rotation.x = C.fRx;
  }

  /** Real joint rotations (radians) read back from the scene graph, for tests */
  jointAngles(): Record<string, number[]> {
    const j = this.j;
    const r = (o?: THREE.Object3D) => (o ? [o.rotation.x, o.rotation.y, o.rotation.z] : [0, 0, 0]);
    return {
      torso: r(j.torso),
      armLShoulder: r(j.armL.shoulder),
      armRShoulder: r(j.armR.shoulder),
      armLElbow: r(j.armL.elbow),
      armRElbow: r(j.armR.elbow),
      legLHip: r(j.legL.hip),
      legRHip: r(j.legR.hip),
      legLKnee: r(j.legL.knee),
      legRKnee: r(j.legR.knee),
    };
  }

  /** Current eased joint values, for tests */
  snapshot(): PoseVec {
    return { ...this.cur };
  }
}
