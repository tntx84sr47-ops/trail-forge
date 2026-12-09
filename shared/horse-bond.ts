/**
 * HORSE-2 stage 4a (LEAD-2, owner 2026-12-07: horses like RDR2 — a bonded horse is better): bond XP grows by riding the
 * same horse, level 1..4 (data/horse-gear.json `bond`), and two skills act in the game today:
 *   sprint_plus (bond 2)  — the dash lasts 1 s longer;
 *   instant_accel (bond 4) — the dash is ready 5 s sooner (cooldown 30 → 25 s).
 * The other four (skid_stop, drift_turn, rear, piaffe) became moves in stage 4b (shared/horse-skills.ts, mount-bar row). Pure and bounded: bond cannot be
 * lost, farmed by teleports or bought; only real metres ridden count (a jump of > 30 m in a tick is a teleport / call).
 * Family rules: no punishment, no decay, nothing to maintain.
 */
import { BOND_LEVELS, bondLevel, bondSkills } from './horse-gear.ts';
import { MOVE_SKILL } from './horse-skills.ts'; // ==== LEAD ==== HORSE-2 4b
import type { GameEvent, GameState, HorseState } from './types.ts';
import { HORSE_CALL_MAX } from './travel.ts'; // ==== LEAD ==== HORSE-2 4c whistle range

export const BOND_M_PER_XP = 20;
type BondHorse = HorseState & { bondXp?: number };

/** Skills that act today (the rest only unlock). */
export const LIVE_SKILLS = ['sprint_plus', 'instant_accel'] as const;
/** Skills that work in the game today: the two bond skills above plus the mount bar's call and follow. */
export const WORKING_SKILLS: readonly string[] = ['call', 'follow', ...LIVE_SKILLS, ...Object.values(MOVE_SKILL)]; // 4b: brake, drift, rear, piaffe are moves now
export const ALL_SKILLS = BOND_LEVELS.flatMap((b) => b.skills);

export function bondInfo(h: HorseState | undefined): { level: number; xp: number; from: number; to: number | null; skills: string[]; next: string[] } {
  const xp = Math.max(0, Math.floor((h as BondHorse | undefined)?.bondXp ?? 0));
  const level = bondLevel(xp);
  const cur = BOND_LEVELS.find((b) => b.level === level)!;
  const nxt = BOND_LEVELS.find((b) => b.level === level + 1);
  return { level, xp, from: cur.xp, to: nxt ? nxt.xp : null, skills: bondSkills(xp), next: nxt ? nxt.skills : [] };
}

const has = (h: HorseState | undefined, skill: string) => bondSkills((h as BondHorse | undefined)?.bondXp ?? 0).includes(skill);
/** Extra seconds of dash from the sprint_plus skill. */
export const bondDashExtra = (h: HorseState | undefined): number => (has(h, 'sprint_plus') ? 1 : 0);
/** Seconds cut from the dash cooldown by the instant_accel skill. */
export const bondCdCut = (h: HorseState | undefined): number => (has(h, 'instant_accel') ? 5 : 0);

/** Add bond XP; returns the new level when it grew, else 0. */
export function bondGain(h: HorseState, n: number): number {
  const b = h as BondHorse;
  const before = bondLevel(b.bondXp ?? 0);
  const add = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  b.bondXp = Math.max(0, Math.floor(b.bondXp ?? 0)) + add;
  const after = bondLevel(b.bondXp);
  return after > before ? after : 0;
}

const last = new WeakMap<HorseState, { x: number; z: number; acc: number }>();
/** Call every tick for the horse being ridden: real metres → bond XP; a level-up gives one toast. */
export function bondTick(h: HorseState | undefined, events: GameEvent[]): void {
  if (!h) return;
  const lp = last.get(h);
  if (!lp) { last.set(h, { x: h.x, z: h.z, acc: 0 }); return; }
  const m = Math.hypot(h.x - lp.x, h.z - lp.z);
  lp.x = h.x; lp.z = h.z;
  if (!(m > 0) || m > 30) return;
  lp.acc += m;
  const n = Math.floor(lp.acc / BOND_M_PER_XP);
  if (n <= 0) return;
  lp.acc -= n * BOND_M_PER_XP;
  const lv = bondGain(h, n);
  if (lv) events.push({ type: 'toast', key: 'toast.horse_bond_up', args: { n: lv } } as GameEvent);
}
export type { GameState };

/** HORSE-2 stage 4c: the whistle carries further as the bond grows — x1 / 1.25 / 1.5 / 2 at bond 1..4 (160 m base). */
export const BOND_CALL_MUL = [1, 1, 1.25, 1.5, 2] as const;
export function bondCallMax(h: HorseState | undefined): number {
  const lv = Math.max(1, Math.min(4, bondInfo(h).level));
  return Math.round(HORSE_CALL_MAX * BOND_CALL_MUL[lv]!);
}
