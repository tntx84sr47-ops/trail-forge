/**
 * ITEMS E10: player work orders. A member posts "bring N <item> (grade ≥ G) to <village>, P coins each"; the whole pay is
 * escrowed at once (no credit, no leverage). Another member — or only the one it names (`to`, e.g. a chore for a child) —
 * delivers at that village, in parts if they like: plain goods from plain bag rows, durable / graded goods as exact unique
 * items (grade ≥ G, not broken) that keep their uid. Each delivered unit is paid from the escrow at once and the goods wait
 * in the poster's box at that village. The poster can cancel (the rest of the escrow comes back, delivered goods stay
 * theirs); at expiry the same happens by itself, also while the poster is offline. A delivery gives no XP: skills grow only
 * from the real gathering / crafting that made the goods. Saved with the world (`market.wo`).
 */
import type { GameEvent, GameState, InvStack } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addItem, putUnique, takePlain, takeUid } from './inventory.ts';
import { acct, claimTx, ensureMarket, MARKET_PAD, txSeen, villageMarket } from './market.ts';
import { isDurable } from './repair.ts';

export const WO_MAX_OPEN = 5;
export const WO_MAX_QTY = 999;
export const WO_MAX_PAY = 9999;
export const WO_TTL = 86_400; // default lifetime, sim seconds
export const WO_TTL_MIN = 600;
export const WO_TTL_MAX = 7 * 86_400;

export interface WorkOrder {
  id: string;
  by: string;
  /** Only this member may deliver (a chore for a named family member). */
  to?: string;
  v: string;
  item: string;
  qty: number;
  filled: number;
  /** Minimum grade (0 = any); durable / graded items only. */
  g: number;
  pay: number;
  /** Coins still held for the units not delivered yet. */
  esc: number;
  t: number;
  exp: number;
}
export interface WoState {
  seq: number;
  orders: WorkOrder[];
  /** pid → village → plain item → qty */
  box: Record<string, Record<string, Record<string, number>>>;
  /** pid → village → unique rows (exact items, uid kept) */
  ubox: Record<string, Record<string, InvStack[]>>;
}

export type WoCommand =
  | { type: 'woPost'; villageId: string; item: string; qty: number; pay: number; g?: number; to?: string; ttl?: number; txId?: string }
  | { type: 'woDeliver'; id: string; qty?: number; uids?: string[]; txId?: string }
  | { type: 'woCancel'; id: string; txId?: string }
  | { type: 'woClaim'; villageId: string; txId?: string };
export type WoResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'self' | 'grade' | 'full';

interface Env {
  events: GameEvent[];
  bagCap?: () => number;
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
const plainRow = (r: InvStack) => r.uid === undefined && r.g === undefined && r.dur === undefined;

export function ensureWo(state: GameState): WoState {
  const mk = ensureMarket(state) as { wo?: WoState };
  const w = mk.wo;
  if (w && Array.isArray(w.orders) && w.box && w.ubox && typeof w.seq === 'number') return w;
  mk.wo = {
    seq: Number.isFinite(w?.seq) ? w!.seq : 0,
    orders: Array.isArray(w?.orders) ? w!.orders : [],
    box: w?.box && typeof w.box === 'object' ? w.box : {},
    ubox: w?.ubox && typeof w.ubox === 'object' ? w.ubox : {},
  };
  return mk.wo;
}

function near(state: GameState, v: string): boolean {
  const m = villageMarket(state, v);
  if (!m) return false;
  const p = state.player.position;
  return Math.hypot(m.center.x - p.x, m.center.z - p.z) <= m.radius + MARKET_PAD;
}
/** Graded goods are delivered as exact unique items; everything else as a plain quantity. */
export const woUnique = (item: string): boolean => isDurable(item);

export function woPost(state: GameState, env: Env, cmd: Extract<WoCommand, { type: 'woPost' }>): WoResult {
  const pid = state.activeId;
  if (!state.players[pid]) return 'bad';
  const ttl = cmd.ttl ?? WO_TTL;
  const g = cmd.g ?? 0;
  if (!(cmd.item in ITEMS) || cmd.item === 'trade_pack' || !isInt(cmd.qty, 1, WO_MAX_QTY) || !isInt(cmd.pay, 1, WO_MAX_PAY) || !isInt(g, 0, 4) || !isInt(ttl, WO_TTL_MIN, WO_TTL_MAX)) return 'bad';
  if (g > 0 && !woUnique(cmd.item)) return 'bad';
  if (cmd.to !== undefined && (cmd.to === pid || !state.players[cmd.to])) return 'bad';
  if (!villageMarket(state, cmd.villageId)) return 'bad';
  if (!near(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const w = ensureWo(state);
  if (w.orders.filter((o) => o.by === pid).length >= WO_MAX_OPEN) {
    toast(env, 'toast.wo_limit', { n: WO_MAX_OPEN }, pid);
    return 'limit';
  }
  const esc = cmd.qty * cmd.pay;
  if (state.coins < esc) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  state.coins -= esc;
  w.seq += 1;
  const o: WorkOrder = { id: `W${w.seq}`, by: pid, v: cmd.villageId, item: cmd.item, qty: cmd.qty, filled: 0, g, pay: cmd.pay, esc, t: state.simTime, exp: state.simTime + ttl };
  if (cmd.to !== undefined) o.to = cmd.to;
  w.orders.push(o);
  toast(env, 'toast.wo_posted', { n: cmd.qty, item: cmd.item, coins: esc }, pid);
  return 'ok';
}

export function woDeliver(state: GameState, env: Env, cmd: Extract<WoCommand, { type: 'woDeliver' }>): WoResult {
  const pid = state.activeId;
  const w = ensureWo(state);
  const o = w.orders.find((x) => x.id === cmd.id);
  if (!o || !state.players[pid]) return 'bad';
  if (o.by === pid) return 'self';
  if (o.to !== undefined && o.to !== pid) return 'bad';
  if (!near(state, o.v)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const left = o.qty - o.filled;
  let rows: InvStack[] = [];
  let n: number;
  if (woUnique(o.item)) {
    const uids = Array.isArray(cmd.uids) ? [...new Set(cmd.uids.filter((u) => typeof u === 'string'))] : [];
    if (!uids.length || uids.length > left) return 'bad';
    rows = uids.map((u) => state.inventory.find((r) => r.uid === u)).filter((r): r is InvStack => !!r);
    if (rows.length !== uids.length || rows.some((r) => r.id !== o.item)) return 'need';
    if (rows.some((r) => (r.g ?? 0) < o.g || !((r.dur ?? 1) > 0))) {
      toast(env, 'toast.wo_grade', undefined, pid);
      return 'grade';
    }
    n = rows.length;
  } else {
    n = cmd.qty as number;
    if (!isInt(n, 1, left)) return 'bad';
    const have = state.inventory.reduce((a, r) => a + (r.id === o.item && plainRow(r) ? r.qty : 0), 0);
    if (have < n) {
      toast(env, 'toast.need', undefined, pid);
      return 'need';
    }
  }
  claimTx(state, cmd.txId);
  if (rows.length) {
    const dst = ((w.ubox[o.by] ??= {})[o.v] ??= []);
    for (const r of rows) {
      const moved = takeUid(state.inventory, r.uid!);
      if (moved) dst.push({ ...moved, qty: 1 });
    }
  } else {
    // E11: across all plain rows (takeItem sees only the first; checking the sum and then takeItem duplicated goods)
    if (!takePlain(state.inventory, o.item, n)) return 'need';
    const box = ((w.box[o.by] ??= {})[o.v] ??= {});
    box[o.item] = (box[o.item] ?? 0) + n;
  }
  const paid = n * o.pay;
  o.esc -= paid;
  o.filled += n;
  state.coins += paid;
  toast(env, 'toast.wo_paid', { n, item: o.item, coins: paid }, pid);
  toast(env, 'toast.wo_delivered', { n, item: o.item }, o.by);
  if (o.filled >= o.qty) {
    w.orders.splice(w.orders.indexOf(o), 1);
    toast(env, 'toast.wo_done', { item: o.item }, o.by);
  }
  return 'ok';
}

/** E11: put plain goods (or 'coins') into a member's box at a village; claimed with woClaim (one box per village). */
export function woBoxPut(state: GameState, pid: string, v: string, item: string, n: number): void {
  if (!(n > 0)) return;
  const box = ((ensureWo(state).box[pid] ??= {})[v] ??= {});
  box[item] = (box[item] ?? 0) + n;
}

/** The rest of the escrow back to the poster (also offline: their slice). */
function close(state: GameState, w: WoState, o: WorkOrder): void {
  const a = acct(state, o.by);
  if (a) a.coins += o.esc;
  else {
    // the poster left the room for good: the coins wait in their box at the village as a claimable stack
    const box = ((w.box[o.by] ??= {})[o.v] ??= {});
    box.coins = (box.coins ?? 0) + o.esc;
  }
  o.esc = 0;
  w.orders.splice(w.orders.indexOf(o), 1);
}

export function woCancel(state: GameState, env: Env, cmd: Extract<WoCommand, { type: 'woCancel' }>): WoResult {
  const pid = state.activeId;
  const w = ensureWo(state);
  const o = w.orders.find((x) => x.id === cmd.id && x.by === pid);
  if (!o) return 'bad';
  if (!claimTx(state, cmd.txId)) return 'dup';
  close(state, w, o);
  toast(env, 'toast.wo_cancelled', undefined, pid);
  return 'ok';
}

export function woClaim(state: GameState, env: Env, cmd: Extract<WoCommand, { type: 'woClaim' }>): WoResult {
  const pid = state.activeId;
  const w = ensureWo(state);
  const box = w.box[pid]?.[cmd.villageId];
  const ub = w.ubox[pid]?.[cmd.villageId];
  if ((!box || !Object.keys(box).length) && !ub?.length) return 'bad';
  if (!near(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (!claimTx(state, cmd.txId)) return 'dup';
  const cap = env.bagCap?.() ?? Infinity;
  let full = false;
  for (const [item, n] of Object.entries(box ?? {})) {
    if (item === 'coins') {
      state.coins += n;
      delete box![item];
      continue;
    }
    if (!state.inventory.some((r) => r.id === item && plainRow(r)) && state.inventory.length >= cap) {
      full = true;
      continue;
    }
    addItem(state.inventory, item as ItemId, n);
    delete box![item];
  }
  for (const r of [...(ub ?? [])]) {
    if (state.inventory.length >= cap) {
      full = true;
      break;
    }
    if (putUnique(state.inventory, r)) ub!.splice(ub!.indexOf(r), 1);
  }
  if (box && !Object.keys(box).length) delete w.box[pid]![cmd.villageId];
  if (w.box[pid] && !Object.keys(w.box[pid]!).length) delete w.box[pid];
  if (ub && !ub.length) delete w.ubox[pid]![cmd.villageId];
  if (w.ubox[pid] && !Object.keys(w.ubox[pid]!).length) delete w.ubox[pid];
  toast(env, full ? 'toast.bag_full' : 'toast.wo_claimed', undefined, pid);
  return full ? 'full' : 'ok';
}

/** World tick: expired orders close and refund the rest of the escrow. */
export function tickContracts(state: GameState, env: Env): void {
  const w = (state.market as { wo?: WoState } | undefined)?.wo;
  if (!w?.orders.length) return;
  for (const o of [...w.orders]) {
    if (state.simTime < o.exp) continue;
    close(state, w, o);
    toast(env, 'toast.wo_expired', { item: o.item }, o.by);
  }
}

/** Read model (Grok G14): open orders at a village, mine / for me flags, what I could deliver now, my box. */
export function woView(state: GameState, pid: string, villageId: string) {
  const w = (state.market as { wo?: WoState } | undefined)?.wo;
  const a = acct(state, pid);
  const inv = a?.inventory ?? [];
  const orders = (w?.orders ?? [])
    .filter((o) => o.v === villageId)
    .map((o) => {
      const left = o.qty - o.filled;
      const can = woUnique(o.item)
        ? inv.filter((r) => r.id === o.item && r.uid !== undefined && (r.g ?? 0) >= o.g && (r.dur ?? 1) > 0).length
        : inv.reduce((s, r) => s + (r.id === o.item && plainRow(r) ? r.qty : 0), 0);
      return { id: o.id, item: o.item, left, filled: o.filled, qty: o.qty, g: o.g, pay: o.pay, exp: o.exp, mine: o.by === pid, forMe: o.to === pid, open: o.to === undefined || o.to === pid, canDeliver: o.by !== pid && (o.to === undefined || o.to === pid) ? Math.min(left, can) : 0 };
    });
  return { orders, box: { ...(w?.box[pid]?.[villageId] ?? {}) }, uniq: (w?.ubox[pid]?.[villageId] ?? []).map((r) => ({ uid: r.uid, id: r.id, g: r.g ?? 0, dur: r.dur })) };
}
