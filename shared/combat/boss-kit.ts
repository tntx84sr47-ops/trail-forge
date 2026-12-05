/**
 * B1 stage 2b — the contract for per-boss mechanics. One boss = one file `shared/combat/boss-<id>.ts` exporting a
 * `BossMechanic`, plus one line in the registry in bosses.ts. This file holds only types and small pure helpers
 * (no imports with side effects), so boss files never form an import cycle with bosses.ts / mobs.ts.
 *
 * Rules every mechanic keeps:
 * - Deterministic: no Math.random, no clocks; everything comes from the tick `dt` and the world state.
 * - Server-authoritative: memory lives in `b.m` (plain JSON, saved and sent with the boss).
 * - Family / Classic never harm anyone: mechanics may change calm, telegraphs and fatigue, never health.
 * - Only online, awake members count (`live`): offline characters are invulnerable and cannot press stations.
 */
import type { GameEvent, GameState } from '../types.ts';
import type { BossAttack, BossDef, BossState } from './bosses.ts';
import type { CombatEnv, Pl } from './mobs.ts';

/** Every way a boss can be hit. melee/bow/crossbow exist only in Hardcore (no gunpowder, no firearms anywhere). */
export type HitHow = 'net' | 'dart' | 'lasso' | 'sling' | 'light' | 'melee' | 'bow' | 'crossbow' | 'mech' | 'soothe';

export interface MechCtx {
  state: GameState;
  b: BossState;
  def: BossDef;
  env: CombatEnv;
  /** Online, awake members inside the arena (empty when called from a projectile hit). */
  live: Pl[];
  family: boolean;
  /** Calm / damage the boss through the normal rules (phases, finish event). Returns true when it finished it. */
  hurt: (amount: number, how: HitHow) => boolean;
  /** Boss event helper (same shape as bosses.ts events). */
  ev: (name: string, extra?: Record<string, unknown>) => GameEvent;
}

/** Something on the ground the client draws: glow mushroom, brazier, mirror, shell, lost light, moon pool… */
export interface Station {
  kind: string;
  x: number;
  z: number;
  /** 0..1 progress of the press/charge. */
  q: number;
  /** Lit / taken / done. */
  on: boolean;
}

export interface BossMechanic {
  /** One line: what the players do (shown in docs and tests). */
  summary: string;
  /** Once at spawn: set up `b.m`. */
  init?(c: MechCtx): void;
  /** Every tick while somebody is in the arena, before the attack machine. Return 'hold' to skip the attack machine. */
  tick?(c: MechCtx, dt: number): void | 'hold';
  /** Incoming calm/damage: return the amount to apply (0 = no effect). Called before the stagger multiplier. */
  hurt?(c: MechCtx, how: HitHow, amount: number): number;
  /** Fatigue / damage multiplier for an attack that is about to land. */
  strike?(c: MechCtx, a: BossAttack): number;
  /** Right after the attack window: 'stagger' to stagger the boss (e.g. Breakwood ends a charge against a tree). */
  afterAttack?(c: MechCtx, a: BossAttack): 'stagger' | void;
  /** Walk speed multiplier (Python King is slow on land). */
  speed?(c: MechCtx): number;
  /** How the fight ends in Hardcore; 'calmed' for bosses that are healed / never slain. */
  finish?(c: MechCtx): 'calmed' | 'defeated';
  /** Stations the client draws (pure function of the boss state). */
  stations?(b: BossState): Station[];
}

/** Mechanic memory (plain JSON numbers / number arrays). */
export type Mem = Record<string, number | number[]>;
export const mem = (b: BossState): Mem => (b.m ??= {});
export const num = (b: BossState, k: string): number => {
  const v = b.m?.[k];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
};
export const arr = (b: BossState, k: string, n: number): number[] => {
  const m = mem(b);
  let v = m[k];
  if (!Array.isArray(v) || v.length !== n) v = m[k] = new Array<number>(n).fill(0);
  return v;
};

/** Points on a ring around the arena centre (stable: from the boss home only). */
export function ring(home: { x: number; z: number }, n: number, r: number, turn = 0): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    out.push({ x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r });
  }
  return out;
}

/** Calm that trickles in every tick (light, stillness, mirrors) is applied in chunks so the event stream stays small. */
export function trickle(c: MechCtx, key: string, perSec: number, dt: number, how: HitHow, chunk = 6): void {
  if (perSec <= 0) return;
  const m = mem(c.b);
  const acc = num(c.b, key) + perSec * dt;
  if (acc < chunk) {
    m[key] = acc;
    return;
  }
  m[key] = 0;
  c.hurt(acc, how);
}

export const near = (p: { x: number; z: number }, q: { x: number; z: number }, r: number): boolean => Math.hypot(p.x - q.x, p.z - q.z) <= r;

/**
 * Shared press-and-hold stations: a station charges while any live member stands within `touch` m, `need` seconds
 * fills it. Several players on one station do not charge it faster. Unfinished charge drops back to 0 when nobody
 * stands there; a full one stays lit (latched). Returns indexes that became lit this tick.
 */
export function chargeStations(
  b: BossState,
  key: string,
  points: readonly { x: number; z: number }[],
  live: readonly Pl[],
  dt: number,
  need: number,
  touch: number,
): number[] {
  if (!Number.isFinite(dt) || dt <= 0 || dt > 1) return [];
  const ch = arr(b, key, points.length);
  const fresh: number[] = [];
  points.forEach((s, i) => {
    const old = Number.isFinite(ch[i]) ? Math.max(0, Math.min(need, ch[i]!)) : 0;
    if (old >= need) {
      ch[i] = need;
      return;
    }
    if (!live.some((p) => near(p.pos, s, touch))) {
      ch[i] = 0;
      return;
    }
    const next = old + dt;
    ch[i] = next >= need - 1e-8 ? need : next;
    if (ch[i] === need) fresh.push(i);
  });
  return fresh;
}

export const litCount = (b: BossState, key: string, n: number, need: number): number => {
  const v = b.m?.[key];
  if (!Array.isArray(v)) return 0;
  let k = 0;
  for (let i = 0; i < n; i++) if ((v[i] ?? 0) >= need) k++;
  return k;
};

export const stationsOf = (b: BossState, kind: string, key: string, points: readonly { x: number; z: number }[], need: number): Station[] => {
  const v = b.m?.[key];
  return points.map((p, i) => {
    const c = Array.isArray(v) && Number.isFinite(v[i]) ? Math.max(0, Math.min(need, v[i]!)) : 0;
    return { kind, x: p.x, z: p.z, q: c / need, on: c >= need };
  });
};
