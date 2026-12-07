/**
 * B1 stage 2b C4 — how a blow feels on the phone, as pure rules (no three.js; root tests import it).
 * - Hit reaction: the struck mob/boss squashes for ~0.25 s; in Hardcore it is also pushed back a little.
 *   Family/Classic: a soft bounce, no push; a calmed creature does a happy hop instead of falling.
 * - Light camera shake through the rig's own `shake` (the same one a falling tree uses): only in Hardcore, only for
 *   blows that land on *this* phone's player or right next to it, and for a boss's heavy blow (stomp/slam/phase).
 *   Family never shakes on blows; only a boss changing phase gives a tiny nudge so the moment reads.
 * - K5 (Hardcore adults only): a melee blow carries its weapon class (strike.ts tags the hit). Each class has its own
 *   weight — hit-stop 60–90 ms on the struck creature, how far it reels and flinches, how long — and this phone's own
 *   blow gives a small camera kick toward the target (MELEE_FEEL). Family/Classic never strike (calm visuals, no gore).
 * Sounds stay in the existing banks (mob-render / boss-render); this module adds none.
 */
import type { GameEvent } from '../../../shared/types.ts';
import { gentle } from '../../../shared/combat/rules.ts';

export interface Reaction {
  /** Seconds left. */
  t: number;
  dur: number;
  /** Squash strength (0.12 = 12 % shorter at the peak). */
  squash: number;
  /** Push-back distance in metres along (dx, dz). */
  push: number;
  dx: number;
  dz: number;
  /** Happy hop height (calmed). */
  hop: number;
  /** OD-2b: flinch — the upper body tips away from the blow by this angle (radians) at the peak. */
  tilt?: number;
  /** Hit-stop: seconds at the start during which the creature's animation holds still (40–90 ms, K5 by weapon). */
  stop: number;
}

export interface Shake {
  amp: number;
  dur: number;
}

/** Shake limits: "light" — a falling tree is 0.09. */
export const SHAKE_HIT = { amp: 0.05, dur: 0.22 };
export const SHAKE_HURT = { amp: 0.08, dur: 0.3 };
export const SHAKE_HEAVY = { amp: 0.07, dur: 0.35 };
export const SHAKE_FAMILY_PHASE = { amp: 0.02, dur: 0.3 };
export const NEAR_SHAKE = 4;
/** Hit-stop on the struck creature only (a whole-world pause is impossible with several phones). */
export const HIT_STOP = { hardcore: 0.06, family: 0.04 };

/**
 * K5 weight of a melee blow by weapon class (Hardcore): hit-stop (s, 60–90 ms), reel distance (m), flinch (rad),
 * reaction length (s), and this phone's camera kick (m) when it was its own blow. The heavier the tool, the bigger
 * every part. A boss reels and flinches at BOSS_WEIGHT of it (it is big), the hit-stop stays.
 */
export const MELEE_FEEL: Readonly<Record<string, { stop: number; push: number; tilt: number; dur: number; kick: number }>> = {
  quick: { stop: 0.06, push: 0.16, tilt: 0.16, dur: 0.2, kick: 0.05 }, // sickle: light and fast
  plain: { stop: 0.06, push: 0.24, tilt: 0.22, dur: 0.24, kick: 0.06 }, // bare hands, lasso, a broken tool
  pierce: { stop: 0.07, push: 0.22, tilt: 0.2, dur: 0.26, kick: 0.07 }, // pick: a sharp jab
  cleave: { stop: 0.075, push: 0.3, tilt: 0.26, dur: 0.28, kick: 0.08 }, // axe
  stun: { stop: 0.09, push: 0.42, tilt: 0.34, dur: 0.34, kick: 0.11 }, // hammer: the heaviest
};
export const BOSS_WEIGHT = 0.4;
/** K5 camera kick length (s): a short punch toward the target and back. */
export const KICK_SEC = 0.12;

export interface Kick {
  t: number;
  amp: number;
  dx: number;
  dz: number;
}
export const NEAR_HEAVY = 12;

/** Body (offset + scale) of a creature while it reacts; identity when it does not. */
export interface Body {
  ox: number;
  oy: number;
  oz: number;
  sy: number;
  sxz: number;
  /** OD-2b flinch: world-space tilt (radians) of the upper body toward +x / +z, i.e. away from the blow. */
  tx: number;
  tz: number;
}
const IDLE: Body = { ox: 0, oy: 0, oz: 0, sy: 1, sxz: 1, tx: 0, tz: 0 };

export class CombatFeel {
  private readonly reacts = new Map<string, Reaction>();
  /** K5: this phone's camera kick (its own melee blow), or null. */
  kick: Kick | null = null;
  /** OS "reduce motion": no shake, no push-back, half the squash, no hit-stop. */
  reduced = false;

  /**
   * Feed one game event. `me` is this phone's player position (and id, for `fx hurt`).
   * Returns a camera shake to play, or null.
   */
  onEvent(ev: GameEvent, family: boolean, me: { id: string; x: number; z: number }): Shake | null {
    if (ev.type === 'fx' && ev.name === 'hurt') {
      return !family && !this.reduced && ev.pid === me.id ? SHAKE_HURT : null;
    }
    if (ev.type !== 'mob' && ev.type !== 'boss') return null;
    const uid = String(ev.uid);
    const d = Math.hypot(ev.x - me.x, ev.z - me.z);
    if (ev.name === 'hit') {
      // Push away from this phone's player when it was close (its own blow), otherwise straight back.
      const len = d > 0.01 ? d : 1;
      const dx = d > 0.01 ? (ev.x - me.x) / len : -Math.sin(ev.yaw ?? 0);
      const dz = d > 0.01 ? (ev.z - me.z) / len : -Math.cos(ev.yaw ?? 0);
      const boss = ev.type === 'boss';
      const calm = this.reduced ? 0.5 : 1;
      // K5: a Hardcore melee blow weighs by its weapon class
      const w = !family ? MELEE_FEEL[String((ev as { role?: string }).role ?? '')] : undefined;
      if (w) {
        const big = boss ? BOSS_WEIGHT : 1;
        this.reacts.set(uid, {
          t: w.dur,
          dur: w.dur,
          squash: (boss ? 0.06 : 0.12) * calm,
          push: this.reduced ? 0 : w.push * big,
          dx,
          dz,
          hop: 0,
          tilt: w.tilt * big * (this.reduced ? 0.4 : 1),
          stop: this.reduced ? 0 : w.stop,
        });
        if ((ev as { pid?: string }).pid === me.id && !this.reduced) this.kick = { t: KICK_SEC, amp: w.kick, dx, dz };
        return d <= NEAR_SHAKE && !this.reduced ? SHAKE_HIT : null;
      }
      this.reacts.set(uid, {
        t: 0.26,
        dur: 0.26,
        squash: (family ? 0.08 : boss ? 0.06 : 0.12) * calm,
        push: this.reduced || family ? 0 : boss ? 0.12 : 0.3,
        dx,
        dz,
        hop: 0,
        // OD-2b: flinch away from the blow; Family a soft sway, a boss barely rocks
        tilt: (family ? 0.07 : boss ? 0.1 : 0.26) * (this.reduced ? 0.4 : 1),
        stop: this.reduced ? 0 : family ? HIT_STOP.family : HIT_STOP.hardcore,
      });
      return !family && !this.reduced && d <= NEAR_SHAKE ? SHAKE_HIT : null;
    }
    if (ev.name === 'calmed') {
      this.reacts.set(uid, { t: 0.5, dur: 0.5, squash: 0.05, push: 0, dx: 0, dz: 0, hop: (ev.type === 'boss' ? 0.5 : 0.35) * (this.reduced ? 0.4 : 1), stop: 0 });
      return null;
    }
    if (ev.type === 'boss' && ev.name === 'phase') {
      if (d > NEAR_HEAVY * 2 || this.reduced) return null;
      return family ? SHAKE_FAMILY_PHASE : SHAKE_HEAVY;
    }
    if (ev.type === 'boss' && ev.name === 'attack') {
      const id = String((ev as { attack?: string }).attack ?? '');
      const heavy = /slam|stomp|heavy|quake|crash|dive|charge|pulse/.test(id);
      return !family && !this.reduced && heavy && d <= NEAR_HEAVY ? SHAKE_HEAVY : null;
    }
    return null;
  }

  /**
   * K5: the camera offset of this phone's kick right now (m, world x/y/z) — a punch toward the target that snaps in
   * (peak at 25 %) and eases back, with a little dip. Zero when there is no kick. Advances the kick by dt.
   */
  kickOffset(dt: number, out: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
    const k = this.kick;
    out.x = out.y = out.z = 0;
    if (!k) return out;
    k.t -= dt;
    if (k.t <= 0) {
      this.kick = null;
      return out;
    }
    const u = 1 - k.t / KICK_SEC;
    const f = k.amp * (u < 0.25 ? Math.sin((Math.PI / 2) * (u / 0.25)) : Math.cos((Math.PI / 2) * ((u - 0.25) / 0.75)));
    out.x = k.dx * f;
    out.z = k.dz * f;
    out.y = -0.35 * f;
    return out;
  }

  /** Advance timers; call once per frame. */
  tick(dt: number): void {
    for (const [k, r] of this.reacts) {
      r.t -= dt;
      if (r.t <= 0) this.reacts.delete(k);
    }
  }

  /** Current body change of one creature (identity when it is not reacting). */
  body(uid: string, out?: Body): Body {
    const r = this.reacts.get(uid);
    if (!r) return IDLE;
    const u = 1 - r.t / r.dur; // 0 → 1
    const pulse = Math.sin(Math.PI * u); // up and back down
    const push = r.push * Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u);
    const b = out ?? ({} as Body); // audit B: renderers pass a scratch body (no allocation per frame)
    b.ox = r.dx * push;
    b.oy = r.hop * pulse;
    b.oz = r.dz * push;
    b.sy = 1 - r.squash * pulse;
    b.sxz = 1 + r.squash * 0.5 * pulse;
    // flinch: snaps in fast (peak at 30 % of the reaction), eases back
    const fl = (r.tilt ?? 0) * (u < 0.3 ? Math.sin((Math.PI / 2) * (u / 0.3)) : Math.cos((Math.PI / 2) * ((u - 0.3) / 0.7)));
    b.tx = r.dx * fl;
    b.tz = r.dz * fl;
    return b;
  }

  /** True during the hit-stop of `uid`: its animation should not advance this frame. */
  frozen(uid: string): boolean {
    const r = this.reacts.get(uid);
    return !!r && r.dur - r.t < r.stop;
  }

  reacting(): number {
    return this.reacts.size;
  }
}

/**
 * Family/Classic calm effects instead of numbers: a soft sparkle over a creature that was calmed a bit, a "sleepy"
 * mark when it is fully calmed. Hardcore shows no marks (and nobody shows damage numbers).
 */
export function markFor(ev: GameEvent, family: boolean): string | null {
  if (ev.type !== 'mob' && ev.type !== 'boss') return null;
  if (ev.name === 'calmed') return '💤';
  if (family && ev.name === 'hit') return '✨';
  return null;
}

// ── one feel for the whole client (mob-render and boss-render share it) ─────────────────────────
export const combatFeel = new CombatFeel();
let shakeFn: ((amp: number, dur: number) => void) | null = null;
export const feelStats = {
  /** OD-2b: boss dust puffs (footfalls, ground strikes). */
  dust: 0,
  /** OD-2b: boss footfall sounds played. */
  steps: 0,
  shakes: 0,
  /** K5: frames with a melee camera kick applied. */
  kicks: 0,
  reactions: 0,
  telegraphs: 0,
  marks: 0,
  /** Boss attacks seen (after their telegraph). */
  attacks: 0,
  /** The last boss telegraph (tests: was the player inside it?). */
  lastTele: null as null | { shape: string; x: number; z: number; yaw: number; radius: number; length: number; angle: number; n: number },
};

/** main.ts hook: the camera rig's shake. */
export function bindCombatShake(fn: (amp: number, dur: number) => void): void {
  shakeFn = fn;
}

/** Feed one game event as seen by this phone. */
let motionChecked = false;
function checkMotion(): void {
  if (motionChecked) return;
  motionChecked = true;
  try {
    const m = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (!m) return;
    combatFeel.reduced = m.matches;
    m.addEventListener?.('change', (e) => (combatFeel.reduced = e.matches));
  } catch {
    /* no media queries (tests) */
  }
}
let markFn: ((uid: string, text: string, boss: boolean) => void) | null = null;
/** Renderers: where calm marks go (calm-marks.ts). */
export function bindCalmMarks(fn: (uid: string, text: string, boss: boolean) => void): void {
  markFn = fn;
}

export function feelEvent(ev: GameEvent, state: { familyMode?: boolean; parental?: { hardcoreUnlocked?: boolean }; activeId: string; player: { position: { x: number; z: number } } }): void {
  checkMotion();
  const mark = markFor(ev, gentle(state));
  if (mark && markFn && (ev.type === 'mob' || ev.type === 'boss')) markFn(String(ev.uid), mark, ev.type === 'boss');
  const p = state.player.position;
  const before = combatFeel.reacting();
  const s = combatFeel.onEvent(ev, gentle(state), { id: state.activeId, x: p.x, z: p.z });
  if (combatFeel.reacting() !== before || (ev.type !== 'fx' && (ev as { name?: string }).name === 'hit')) feelStats.reactions++;
  if (s && shakeFn) {
    shakeFn(s.amp, s.dur);
    feelStats.shakes++;
  }
}

const SCRATCH: Body = { ox: 0, oy: 0, oz: 0, sy: 1, sxz: 1, tx: 0, tz: 0 };
/** Apply the reaction of `uid` to a creature group whose base pose was just set. */
export function applyFeel(uid: string, group: { position: { x: number; y: number; z: number }; scale: { set(x: number, y: number, z: number): void }; userData: Record<string, unknown> }): void {
  const b = combatFeel.body(uid, SCRATCH);
  const base = (group.userData.feelBase as number | undefined) ?? 1;
  group.position.x += b.ox;
  group.position.y += b.oy;
  group.position.z += b.oz;
  group.scale.set(base * b.sxz, base * b.sy, base * b.sxz);
  group.userData.feelSy = b.sy; // the hit reaction alone (OD-2b body motion multiplies the scale afterwards)
  group.userData.feelTx = b.tx; // OD-2b flinch, turned into the creature's own lean/roll by applyBody
  group.userData.feelTz = b.tz;
}

const KICK: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
/** K5 main.ts hook (through BossRender.kick): add this phone's melee camera kick after the rig placed the camera. */
export function applyCombatKick(camera: { position: { x: number; y: number; z: number } }, dt: number): void {
  const o = combatFeel.kickOffset(dt, KICK);
  if (!o.x && !o.y && !o.z) return;
  camera.position.x += o.x;
  camera.position.y += o.y;
  camera.position.z += o.z;
  feelStats.kicks++;
}
