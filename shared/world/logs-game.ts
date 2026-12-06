/**
 * WORLD W-C1 — glue between the felled-log physics (logs.ts) and the game state: who pushes logs, picking one up with
 * 'action', and the wood pile a log turns into when there are too many. create-game only calls these (hook lines).
 */
import type { GameEvent, GameState, GroundDrop } from '../types.ts';
import { logToPick, type FelledLog } from './logs.ts';

export { fellTree, stepLogs } from './logs.ts';

/** Bodies that push logs: the active member and every other online member (offline characters are never moved). */
export function logWalkers(state: GameState): GameState['player'][] {
  const out: GameState['player'][] = [state.player];
  for (const [id, sl] of Object.entries(state.slices ?? {})) if (sl?.player && state.players[id]?.online) out.push(sl.player);
  return out;
}

/** The wood pile a log becomes (cap overflow): same wood, lying where the log was. */
export function logPile(l: FelledLog, id: string): GroundDrop {
  return { id, item: 'wood', qty: l.qty, x: l.x, y: l.y, z: l.z, fx: l.x, fy: l.y, fz: l.z, t: 1 };
}

/**
 * 'action' next to a lying log: `give(qty)` adds the wood (false = no bag room, the log stays). Returns true when the
 * action was used by a log (picked up, or bag full with a toast).
 */
export function pickLog(state: GameState, give: (qty: number) => boolean, events: GameEvent[]): boolean {
  const p = state.player.position;
  const l = logToPick(state.logs, p.x, p.z);
  if (!l) return false;
  if (!give(l.qty)) {
    events.push({ type: 'toast', key: 'toast.bag_full' });
    return true;
  }
  state.logs!.splice(state.logs!.indexOf(l), 1);
  events.push({ type: 'fx', name: 'gather', x: l.x, y: l.y + 0.3, z: l.z });
  return true;
}
