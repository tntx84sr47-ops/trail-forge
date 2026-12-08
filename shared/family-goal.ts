/**
 * LEAD S-7480564 — the family goal bar: a grown-up picks what the family saves for (a horse, a boat, …) and the family
 * store's coins fill the bar. Everyone (the child too) adds to it with the store's existing «Put» buttons; nothing new
 * moves money here, so coins stay conserved by the family store itself. The goal lives in state.market.goal (saved with
 * the market, kept by ensureMarket). Targets are balancing proposals; a grown-up can raise or lower one in steps of 10.
 */
import type { GameEvent, GameState } from './types.ts';
import { ensureMarket } from './market.ts';

export const GOALS = {
  horse: { icon: '🐴', target: 150 },
  boat: { icon: '🛶', target: 120 },
  cart: { icon: '🛒', target: 80 },
  house: { icon: '🏠', target: 300 },
  treat: { icon: '🍯', target: 30 },
} as const;
export type GoalKind = keyof typeof GOALS;
export const GOAL_STEP = 10;
export const GOAL_MIN = 10;
export const GOAL_MAX = 5000;

export interface FamilyGoal {
  kind: GoalKind;
  target: number;
  /** Member who set it and the sim time. */
  by: string;
  t: number;
}

export type FamilyGoalCmd =
  | { type: 'familyGoal'; op: 'set'; kind: GoalKind }
  | { type: 'familyGoal'; op: 'adjust'; delta: number }
  | { type: 'familyGoal'; op: 'clear' };

const isKind = (k: unknown): k is GoalKind => typeof k === 'string' && Object.prototype.hasOwnProperty.call(GOALS, k);

/** The current goal, or null (also null outside a Family world, or when a save holds something malformed). */
export function familyGoal(state: GameState): FamilyGoal | null {
  if (!state.familyMode) return null;
  const g = (ensureMarket(state) as { goal?: unknown }).goal as Partial<FamilyGoal> | undefined;
  if (!g || !isKind(g.kind) || !Number.isFinite(g.target)) return null;
  return { kind: g.kind, target: Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(g.target!))), by: String(g.by ?? ''), t: Number(g.t) || 0 };
}

/** Coins saved toward the goal (the family store), the target and the share 0..1. */
export function goalProgress(state: GameState): { have: number; target: number; share: number; done: boolean } | null {
  const g = familyGoal(state);
  if (!g) return null;
  const have = ensureMarket(state).family.coins;
  return { have, target: g.target, share: Math.min(1, have / g.target), done: have >= g.target };
}

/** Only a grown-up in a Family world sets, changes or clears the goal; the child sees it and saves toward it. */
export function canSetGoal(state: GameState, pid: string): boolean {
  const prof = state.players[pid]?.profile ?? state.parental.profile; // solo worlds have no players record
  return !!state.familyMode && prof === 'adult';
}

export function familyGoalCommand(state: GameState, cmd: FamilyGoalCmd, events: GameEvent[]): boolean {
  const pid = state.activeId;
  if (!canSetGoal(state, pid)) {
    events.push({ type: 'toast', key: 'toast.goal_grownup', pid });
    return false;
  }
  const m = ensureMarket(state) as { goal?: FamilyGoal };
  if (cmd.op === 'clear') {
    if (!m.goal) return false;
    delete m.goal;
    return true;
  }
  if (cmd.op === 'set') {
    if (!isKind(cmd.kind)) return false;
    m.goal = { kind: cmd.kind, target: GOALS[cmd.kind].target, by: pid, t: Math.floor(state.simTime) };
    events.push({ type: 'toast', key: 'toast.goal_set', args: { icon: GOALS[cmd.kind].icon, n: m.goal.target } });
    return true;
  }
  const cur = familyGoal(state);
  const d = Math.round(Number(cmd.delta) / GOAL_STEP) * GOAL_STEP;
  if (!cur || !d) return false;
  const target = Math.min(GOAL_MAX, Math.max(GOAL_MIN, cur.target + d));
  if (target === cur.target) return false;
  m.goal = { ...cur, target };
  return true;
}
