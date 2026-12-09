/**
 * HORSE-2 stage 4b (LEAD, T-44): the four bond skills that only unlocked until now become real moves on the mount bar.
 *   skid_stop  (bond 2) «Brake»  — the horse stops almost on the spot (speed x0.08 for 0.9 s, a running Dash ends);
 *   drift_turn (bond 3) «Drift»  — a hard turn that keeps speed (x0.55 for 1.2 s);
 *   rear       (bond 3) «Rear»   — the horse rears and stands for 1.6 s (a greeting / photo moment);
 *   piaffe     (bond 4) «Piaffe» — a proud trot in place for 3 s.
 * Family rules: no stamina cost, no hunger cost, nothing can hurt the horse or the rider, bond is never lost. Only one move
 * runs at a time; a short rest (shared cooldown) stops button mashing. Pure and bounded, state lives on the horse.
 */
import { bondSkills } from './horse-gear.ts';
import type { GameEvent, GameState, HorseState } from './types.ts';

const riddenHorse = (state: GameState): HorseState | undefined =>
  state.horses.find((h) => h.mounted) ?? (state.player.mounted ? state.horses.find((h) => h.tamed) : undefined); // same rule as horse-aa.ts, local to avoid an import cycle

export type HorseMove = 'skid' | 'drift' | 'rear' | 'piaffe';
export const MOVES: readonly HorseMove[] = ['skid', 'drift', 'rear', 'piaffe'];
/** The bond skill each move needs. */
export const MOVE_SKILL: Record<HorseMove, string> = { skid: 'skid_stop', drift: 'drift_turn', rear: 'rear', piaffe: 'piaffe' };
/** Seconds a move lasts and the speed it leaves (1 = full speed). */
export const MOVE_FX: Record<HorseMove, { sec: number; mul: number }> = {
  skid: { sec: 0.9, mul: 0.08 },
  drift: { sec: 1.2, mul: 0.55 },
  rear: { sec: 1.6, mul: 0 },
  piaffe: { sec: 3, mul: 0 },
};
export const MOVE_REST = 2.5;

export type MoveHorse = HorseState & { moveT?: number; move?: HorseMove; moveCd?: number; bondXp?: number };

export const knowsMove = (h: HorseState | undefined, m: HorseMove): boolean =>
  !!h && bondSkills((h as MoveHorse).bondXp ?? 0).includes(MOVE_SKILL[m]);

/** Moves this horse knows, in button order. */
export const knownMoves = (h: HorseState | undefined): HorseMove[] => MOVES.filter((m) => knowsMove(h, m));

/** The move running now (0 left = none). */
export const moveNow = (h: HorseState | undefined): HorseMove | null => {
  const x = h as MoveHorse | undefined;
  return x && (x.moveT ?? 0) > 0 && x.move && MOVES.includes(x.move) ? x.move : null;
};

/** Why a move cannot start (null = it can). */
export function moveBlock(state: GameState, m: HorseMove): 'dismounted' | 'unknown' | 'rest' | 'downed' | null {
  const h = riddenHorse(state);
  if (!state.player.mounted || !h) return 'dismounted';
  if (!MOVES.includes(m) || !knowsMove(h, m)) return 'unknown';
  if ((h.hp ?? 1) <= 0) return 'downed';
  if (((h as MoveHorse).moveCd ?? 0) > 0.05 || moveNow(h)) return 'rest';
  return null;
}

/** Start a move; returns false (and changes nothing) when it cannot start. */
export function startMove(state: GameState, m: HorseMove, events: GameEvent[]): boolean {
  if (moveBlock(state, m)) return false;
  const h = riddenHorse(state) as MoveHorse;
  const fx = MOVE_FX[m];
  h.move = m;
  h.moveT = fx.sec;
  h.moveCd = fx.sec + MOVE_REST;
  if (m === 'skid') h.dashT = 0; // a brake ends a running Dash (the cooldown is not refunded)
  events.push({ type: 'toast', key: `toast.horse_move_${m}` });
  return true;
}

/** Speed factor of the running move (1 when none). Used by aaRideMul. */
export function moveSpeedMul(h: HorseState | undefined): number {
  const m = moveNow(h);
  return m ? MOVE_FX[m].mul : 1;
}

/** Timers; call from the per-horse tick. */
export function tickMove(h: HorseState, dt: number): void {
  const x = h as MoveHorse;
  if ((x.moveT ?? 0) > 0) x.moveT = Math.max(0, (x.moveT ?? 0) - dt);
  if ((x.moveCd ?? 0) > 0) x.moveCd = Math.max(0, (x.moveCd ?? 0) - dt);
  if ((x.moveT ?? 0) <= 0 && x.move) x.move = undefined;
}
