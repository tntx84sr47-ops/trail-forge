/**
 * ITEMS I-D4a — "Send by freight" from a far box (queue C).
 *
 * Goods waiting in the member's own boxes at a far village (work-order / freight box, exchange hub box, workshop boxes
 * there) can be put on a courier offer from anywhere: `frPostBox {from, dest, item, qty, pay?}`. It is the same E11 freight
 * job as `frPost` — the pay is escrowed now, the goods stay AT `from` (escrowed in the job instead of the box) and travel
 * only in a real hauler's bag (no teleport). Cancel / expiry return them to the poster's box at `from` (E11 rules), so
 * nothing is ever lost. Plain goods only (durable / graded rows keep their uid and are fetched by hand).
 */
import type { GameEvent, GameState } from './types.ts';
import { ITEMS } from './data.ts';
import { claimTx, txSeen, villageMarket } from './market.ts';
import { isDurable } from './repair.ts';
import { ensureFr, frQuote, FR_DUR, FR_MAX_OPEN, FR_MAX_PAY, FR_MAX_QTY, FR_TTL, type FreightJob } from './freight.ts';

type Box = Record<string, number>;
interface Mk {
  wo?: { box?: Record<string, Record<string, Box>> };
  book?: { box?: Record<string, Record<string, Box>> };
  prod?: { box?: Record<string, Record<string, Box>> };
}
export interface FrBoxCmd {
  type: 'frPostBox';
  from: string;
  dest: string;
  item: string;
  qty: number;
  /** Coins offered; default = the freight quote. */
  pay?: number;
  txId?: string;
}
export type FrBoxResult = 'ok' | 'dup' | 'bad' | 'need' | 'limit';

/** The member's boxes at village `v`, in the order goods are taken: work-order box, exchange box, workshop boxes. */
function boxesAt(state: GameState, pid: string, v: string): Box[] {
  const mk = (state.market ?? {}) as Mk;
  const out: Box[] = [];
  const wo = mk.wo?.box?.[pid]?.[v];
  if (wo) out.push(wo);
  const bk = mk.book?.box?.[pid]?.[v];
  if (bk) out.push(bk);
  for (const [site, b] of Object.entries(mk.prod?.box?.[pid] ?? {})) if (site.split(':')[1] === v) out.push(b);
  return out;
}

const sendable = (item: string) => item in ITEMS && item !== 'coins' && item !== 'trade_pack' && !isDurable(item);

/** Plain goods the member could send from village `v` (item → units), summed over all boxes there. */
export function boxStock(state: GameState, pid: string, v: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of boxesAt(state, pid, v))
    for (const [item, n] of Object.entries(b)) if (n > 0 && sendable(item)) out[item] = (out[item] ?? 0) + n;
  return out;
}

const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

export function frPostBox(state: GameState, env: { events: GameEvent[] }, cmd: FrBoxCmd): FrBoxResult {
  const pid = state.activeId;
  const toast = (key: string, args?: Record<string, string | number>) => env.events.push({ type: 'toast', key, args, pid });
  if (!state.players[pid] || typeof cmd.item !== 'string' || !sendable(cmd.item)) return 'bad';
  if (cmd.from === cmd.dest || !villageMarket(state, cmd.from) || !villageMarket(state, cmd.dest)) return 'bad';
  if (!isInt(cmd.qty, 1, FR_MAX_QTY)) return 'bad';
  const q = frQuote(state, cmd.from, cmd.dest, cmd.item, cmd.qty);
  if (!q) return 'bad';
  const pay = cmd.pay ?? q.pay;
  if (!isInt(pay, 1, FR_MAX_PAY)) return 'bad';
  if (txSeen(state, cmd.txId)) return 'dup';
  const f = ensureFr(state);
  if (f.jobs.filter((j) => j.by === pid).length >= FR_MAX_OPEN) {
    toast('toast.fr_limit', { n: FR_MAX_OPEN });
    return 'limit';
  }
  if (state.coins < pay || (boxStock(state, pid, cmd.from)[cmd.item] ?? 0) < cmd.qty) {
    toast('toast.need');
    return 'need';
  }
  claimTx(state, cmd.txId);
  let left = cmd.qty;
  for (const b of boxesAt(state, pid, cmd.from)) {
    const n = Math.min(left, b[cmd.item] ?? 0);
    if (n <= 0) continue;
    b[cmd.item]! -= n;
    if (b[cmd.item]! <= 0) delete b[cmd.item];
    left -= n;
    if (!left) break;
  }
  state.coins -= pay;
  f.seq += 1;
  const dur = Math.max(FR_DUR, q.dur);
  const j: FreightJob = { id: `F${f.seq}`, by: pid, from: cmd.from, dest: cmd.dest, item: cmd.item, qty: cmd.qty, pay, col: 0, esc: pay, goods: cmd.qty, t: state.simTime, exp: state.simTime + FR_TTL, dur };
  f.jobs.push(j);
  toast('toast.fr_posted', { n: cmd.qty, item: cmd.item, coins: pay });
  return 'ok';
}
