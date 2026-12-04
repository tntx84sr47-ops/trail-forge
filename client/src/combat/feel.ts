/**
 * B1 stage 2b C4 — how a blow feels on the phone, as pure rules (no three.js; root tests import it).
 * - Hit reaction: the struck mob/boss squashes for ~0.25 s; in Hardcore it is also pushed back a little.
 *   Family/Classic: a soft bounce, no push; a calmed creature does a happy hop instead of falling.
 * - Light camera shake through the rig's own `shake` (the same one a falling tree uses): only in Hardcore, only for
 *   blows that land on *this* phone's player or right next to it, and for a boss's heavy blow (stomp/slam/phase).
 *   Family never shakes on blows; only a boss changing phase gives a tiny nudge so the moment reads.
 * Sounds stay in the existing banks (mob-render / boss-render); this module adds none.
 */
import type { GameEvent } from '../../../shared/types.ts';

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
export const NEAR_HEAVY = 12;

/** Body (offset + scale) of a creature while it reacts; identity when it does not. */
export interface Body {
  ox: number;
  oy: number;
  oz: number;
  sy: number;
  sxz: number;
}
const IDLE: Body = { ox: 0, oy: 0, oz: 0, sy: 1, sxz: 1 };

export class CombatFeel {
  private readonly reacts = new Map<string, Reaction>();

  /**
   * Feed one game event. `me` is this phone's player position (and id, for `fx hurt`).
   * Returns a camera shake to play, or null.
   */
  onEvent(ev: GameEvent, family: boolean, me: { id: string; x: number; z: number }): Shake | null {
    if (ev.type === 'fx' && ev.name === 'hurt') {
      return !family && ev.pid === me.id ? SHAKE_HURT : null;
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
      this.reacts.set(uid, {
        t: 0.26,
        dur: 0.26,
        squash: family ? 0.08 : boss ? 0.06 : 0.12,
        push: family ? 0 : boss ? 0.12 : 0.3,
        dx,
        dz,
        hop: 0,
      });
      return !family && d <= NEAR_SHAKE ? SHAKE_HIT : null;
    }
    if (ev.name === 'calmed') {
      this.reacts.set(uid, { t: 0.5, dur: 0.5, squash: 0.05, push: 0, dx: 0, dz: 0, hop: ev.type === 'boss' ? 0.5 : 0.35 });
      return null;
    }
    if (ev.type === 'boss' && ev.name === 'phase') {
      if (d > NEAR_HEAVY * 2) return null;
      return family ? SHAKE_FAMILY_PHASE : SHAKE_HEAVY;
    }
    if (ev.type === 'boss' && ev.name === 'attack') {
      const id = String((ev as { attack?: string }).attack ?? '');
      const heavy = /slam|stomp|heavy|quake|crash|dive|charge|pulse/.test(id);
      return !family && heavy && d <= NEAR_HEAVY ? SHAKE_HEAVY : null;
    }
    return null;
  }

  /** Advance timers; call once per frame. */
  tick(dt: number): void {
    for (const [k, r] of this.reacts) {
      r.t -= dt;
      if (r.t <= 0) this.reacts.delete(k);
    }
  }

  /** Current body change of one creature (identity when it is not reacting). */
  body(uid: string): Body {
    const r = this.reacts.get(uid);
    if (!r) return IDLE;
    const u = 1 - r.t / r.dur; // 0 → 1
    const pulse = Math.sin(Math.PI * u); // up and back down
    const push = r.push * Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u);
    return {
      ox: r.dx * push,
      oy: r.hop * pulse,
      oz: r.dz * push,
      sy: 1 - r.squash * pulse,
      sxz: 1 + r.squash * 0.5 * pulse,
    };
  }

  reacting(): number {
    return this.reacts.size;
  }
}

// ── one feel for the whole client (mob-render and boss-render share it) ─────────────────────────
export const combatFeel = new CombatFeel();
let shakeFn: ((amp: number, dur: number) => void) | null = null;
export const feelStats = { shakes: 0, reactions: 0 };

/** main.ts hook: the camera rig's shake. */
export function bindCombatShake(fn: (amp: number, dur: number) => void): void {
  shakeFn = fn;
}

/** Feed one game event as seen by this phone. */
export function feelEvent(ev: GameEvent, state: { familyMode?: boolean; activeId: string; player: { position: { x: number; z: number } } }): void {
  const p = state.player.position;
  const before = combatFeel.reacting();
  const s = combatFeel.onEvent(ev, !!state.familyMode, { id: state.activeId, x: p.x, z: p.z });
  if (combatFeel.reacting() !== before || (ev.type !== 'fx' && (ev as { name?: string }).name === 'hit')) feelStats.reactions++;
  if (s && shakeFn) {
    shakeFn(s.amp, s.dur);
    feelStats.shakes++;
  }
}

/** Apply the reaction of `uid` to a creature group whose base pose was just set. */
export function applyFeel(uid: string, group: { position: { x: number; y: number; z: number }; scale: { set(x: number, y: number, z: number): void }; userData: Record<string, unknown> }): void {
  const b = combatFeel.body(uid);
  const base = (group.userData.feelBase as number | undefined) ?? 1;
  group.position.x += b.ox;
  group.position.y += b.oy;
  group.position.z += b.oz;
  group.scale.set(base * b.sxz, base * b.sy, base * b.sxz);
}
