/**
 * ITEMS IQ4b — gear lots on the exchange (coord/QA.md IQ4: "item grades and exact UID where needed"). The plain goods book
 * (shared/orderbook.ts) trades fungible stacks; a tool or a piece of gear is unique (uid row: grade, condition, maker), so
 * it is sold as a lot — one exact item at a fixed price at a hub:
 *  - lotList: the seller must stand at the hub; the row leaves the bag whole and rests in escrow on the book;
 *  - lotBuy: discovery is global (any member can buy from anywhere), fulfilment is physical — the item lands in the buyer's
 *    gear box at that hub and is claimed there (lotClaim). Coins move at once: buyer pays price + 1 %, seller gets price − 1 %,
 *    both fees are the book's explicit sink. A member never buys their own lot;
 *  - lotCancel / expiry: the row goes to the seller's gear box at the hub (never deleted; broken gear stays repairable);
 *  - every command is idempotent by txId; a uid can only ever be in one place (invariants.ts walks lots and boxes).
 */
import type { GameEvent, GameState, InvStack } from './types.ts';
import { putUnique, takeUid } from './inventory.ts';
import { isDurable } from './repair.ts';
import { acct, claimTx, MARKET_PAD, txSeen, villageMarket } from './market.ts';
import { ensureBook, exchangeHubs, feeOn, MAX_PRICE, TTL_DEFAULT, TTL_MAX, TTL_MIN, type Book } from './orderbook.ts';

export const LOT_MAX_OPEN = 10; // lots one member may list at once
export const LOT_MAX_HUB = 200; // lots resting at one hub
export const LOT_FILL_KEEP = 100;

export interface Lot {
  id: string;
  pid: string;
  v: string;
  /** The item itself (uid, grade, condition, maker, sidegrade), exactly as it left the bag. */
  row: InvStack;
  price: number;
  t: number;
  exp: number;
}
export interface LotFill {
  id: string;
  v: string;
  item: string;
  g: number;
  price: number;
  buyer: string;
  seller: string;
  t: number;
}
/** IQ4c: a funded buy request "any <item> of grade ≥ minG for ≤ price" at a hub (coins escrowed in `esc`). */
export interface LotReq {
  id: string;
  pid: string;
  v: string;
  item: string;
  minG: number;
  price: number;
  esc: number;
  t: number;
  exp: number;
}
export const WATCH_MAX = 20;
/** Lot fields on the book (optional: old saves and fresh worlds have none). */
export type LotBook = Book & {
  lots?: Lot[];
  lotBox?: Record<string, Record<string, InvStack[]>>;
  lotFills?: LotFill[];
  /** IQ4c */
  lotReqs?: LotReq[];
  /** IQ4c: item ids each member watches (★): a toast when one is listed at any hub. */
  watch?: Record<string, string[]>;
};

export type LotResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'self' | 'full';
export type LotCommand =
  | { type: 'lotList'; villageId: string; uid: string; price: number; ttl?: number; txId?: string }
  | { type: 'lotBuy'; id: string; txId?: string }
  | { type: 'lotCancel'; id: string; txId?: string }
  | { type: 'lotClaim'; villageId: string; txId?: string }
  | { type: 'lotReq'; villageId: string; item: string; minG: number; price: number; ttl?: number; txId?: string }
  | { type: 'lotReqCancel'; id: string; txId?: string }
  | { type: 'lotWatch'; item: string; on: boolean };

interface Env {
  events: GameEvent[];
  bagCap?: () => number;
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

function lotBook(state: GameState): LotBook {
  const b = ensureBook(state) as LotBook;
  if (!Array.isArray(b.lots)) b.lots = [];
  else if (b.lots.some((l) => !l?.row || typeof l.row.uid !== 'string')) b.lots = b.lots.filter((l) => l?.row && typeof l.row.uid === 'string'); // broken save entries
  if (!b.lotBox || typeof b.lotBox !== 'object') b.lotBox = {};
  if (!Array.isArray(b.lotFills)) b.lotFills = [];
  if (!Array.isArray(b.lotReqs)) b.lotReqs = [];
  else if (b.lotReqs.some((r) => !r || typeof r.item !== 'string' || !Number.isFinite(r.esc))) b.lotReqs = b.lotReqs.filter((r) => r && typeof r.item === 'string' && Number.isFinite(r.esc));
  if (!b.watch || typeof b.watch !== 'object') b.watch = {};
  for (const [k, w] of Object.entries(b.watch)) if (!Array.isArray(w)) delete b.watch[k];
  return b;
}
function nearHub(state: GameState, v: string): boolean {
  const m = villageMarket(state, v);
  if (!m) return false;
  const p = state.player.position;
  return Math.hypot(m.center.x - p.x, m.center.z - p.z) <= m.radius + MARKET_PAD;
}
function toBox(b: LotBook, pid: string, v: string, row: InvStack): void {
  const hubs = (b.lotBox![pid] ??= {});
  if (!Array.isArray(hubs[v])) hubs[v] = [];
  hubs[v]!.push(row);
}

/** A lot changes hands at `price`: the seller is paid (price − fee), both fees are sunk, the item goes to the buyer's
 *  gear box at the lot's hub. The buyer's side (price + fee) is paid by the caller (wallet or request escrow). */
function settleLot(state: GameState, env: Env, b: LotBook, lot: Lot, buyer: string, price: number): void {
  const fee = feeOn(price);
  acct(state, lot.pid)!.coins += price - fee;
  b.sunk += 2 * fee;
  b.lots!.splice(b.lots!.indexOf(lot), 1);
  toBox(b, buyer, lot.v, lot.row);
  b.seq += 1;
  b.lotFills!.push({ id: `LF${b.seq}`, v: lot.v, item: lot.row.id, g: lot.row.g ?? 0, price, buyer, seller: lot.pid, t: state.simTime });
  if (b.lotFills!.length > LOT_FILL_KEEP) b.lotFills!.splice(0, b.lotFills!.length - LOT_FILL_KEEP);
  toast(env, 'toast.lot_bought', { price }, buyer);
  toast(env, 'toast.lot_sold', { price: price - fee }, lot.pid);
}
const fits = (lot: Lot, r: LotReq): boolean => lot.v === r.v && lot.row.id === r.item && (lot.row.g ?? 0) >= r.minG && lot.pid !== r.pid && lot.price <= r.price;
/** A request fills from one lot: the buyer's escrow pays price + fee, the rest of the escrow goes back, the request closes. */
function fillReq(state: GameState, env: Env, b: LotBook, r: LotReq, lot: Lot, price: number): void {
  const buyer = acct(state, r.pid);
  r.esc -= price + feeOn(price);
  if (buyer && r.esc > 0) buyer.coins += r.esc;
  r.esc = 0;
  b.lotReqs!.splice(b.lotReqs!.indexOf(r), 1);
  settleLot(state, env, b, lot, r.pid, price);
}
const openCount = (b: LotBook, pid: string): number => b.lots!.filter((l) => l.pid === pid).length + b.lotReqs!.filter((r) => r.pid === pid).length;

/** List one unique item from the bag at this hub. */
export function lotList(state: GameState, env: Env, cmd: Extract<LotCommand, { type: 'lotList' }>): LotResult {
  const pid = state.activeId;
  if (!exchangeHubs(state).includes(cmd.villageId) || typeof cmd.uid !== 'string' || !isInt(cmd.price, 1, MAX_PRICE)) return 'bad';
  const row = state.inventory.find((r) => r.uid === cmd.uid);
  if (!row) return txSeen(state, cmd.txId) ? 'dup' : 'need';
  if (!nearHub(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const b = lotBook(state);
  if (openCount(b, pid) >= LOT_MAX_OPEN) {
    toast(env, 'toast.order_limit', { n: LOT_MAX_OPEN }, pid);
    return 'limit';
  }
  if (b.lots!.filter((l) => l.v === cmd.villageId).length >= LOT_MAX_HUB) {
    toast(env, 'toast.lot_full', undefined, pid);
    return 'full';
  }
  claimTx(state, cmd.txId);
  const taken = takeUid(state.inventory, cmd.uid)!;
  delete taken.eq; // no longer the active tool
  b.seq += 1;
  const ttl = isInt(cmd.ttl, TTL_MIN, TTL_MAX) ? cmd.ttl : TTL_DEFAULT;
  const lot: Lot = { id: `L${b.seq}`, pid, v: cmd.villageId, row: { ...taken, qty: 1 }, price: cmd.price, t: state.simTime, exp: state.simTime + ttl };
  b.lots!.push(lot);
  toast(env, 'toast.lot_listed', { price: cmd.price }, pid);
  // IQ4c: a resting buy request that wants this item fills at once, at the request's price (it was there first);
  // highest price first, then the oldest
  let best: LotReq | undefined;
  for (const r of b.lotReqs!) if (fits(lot, r) && acct(state, r.pid) && (!best || r.price > best.price || (r.price === best.price && r.t < best.t))) best = r;
  if (best) fillReq(state, env, b, best, lot, best.price);
  else for (const [w, items] of Object.entries(b.watch!)) if (w !== pid && items.includes(lot.row.id)) toast(env, 'toast.lot_watch', { item: lot.row.id, price: lot.price }, w);
  return 'ok';
}

/** Buy a lot from anywhere: coins move now, the item waits in the buyer's gear box at the lot's hub. */
export function lotBuy(state: GameState, env: Env, cmd: Extract<LotCommand, { type: 'lotBuy' }>): LotResult {
  const pid = state.activeId;
  const b = lotBook(state);
  const lot = b.lots!.find((l) => l.id === cmd.id);
  if (!lot) return txSeen(state, cmd.txId) ? 'dup' : 'bad';
  if (lot.pid === pid) {
    toast(env, 'toast.order_self', undefined, pid);
    return 'self';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const fee = feeOn(lot.price);
  if (state.coins < lot.price + fee) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  if (!acct(state, lot.pid)) return 'bad';
  claimTx(state, cmd.txId);
  state.coins -= lot.price + fee;
  settleLot(state, env, b, lot, pid, lot.price);
  return 'ok';
}

/**
 * IQ4c: place a funded buy request from anywhere: "any <item> of grade ≥ minG for ≤ price coins" at a hub. The coins
 * (price + fee) are held; the cheapest matching lot there fills it at once at the lot's price, else it rests until a
 * matching lot is listed, it is cancelled or it expires (then the escrow comes back whole).
 */
export function lotReq(state: GameState, env: Env, cmd: Extract<LotCommand, { type: 'lotReq' }>): LotResult {
  const pid = state.activeId;
  if (!exchangeHubs(state).includes(cmd.villageId) || typeof cmd.item !== 'string' || !isDurable(cmd.item)) return 'bad';
  if (!isInt(cmd.minG, 0, 4) || !isInt(cmd.price, 1, MAX_PRICE)) return 'bad';
  if (txSeen(state, cmd.txId)) return 'dup';
  const b = lotBook(state);
  if (openCount(b, pid) >= LOT_MAX_OPEN) {
    toast(env, 'toast.order_limit', { n: LOT_MAX_OPEN }, pid);
    return 'limit';
  }
  if (b.lotReqs!.filter((r) => r.v === cmd.villageId).length >= LOT_MAX_HUB) {
    toast(env, 'toast.lot_full', undefined, pid);
    return 'full';
  }
  const esc = cmd.price + feeOn(cmd.price);
  if (state.coins < esc) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  state.coins -= esc;
  b.seq += 1;
  const ttl = isInt(cmd.ttl, TTL_MIN, TTL_MAX) ? cmd.ttl : TTL_DEFAULT;
  const r: LotReq = { id: `R${b.seq}`, pid, v: cmd.villageId, item: cmd.item, minG: cmd.minG, price: cmd.price, esc, t: state.simTime, exp: state.simTime + ttl };
  b.lotReqs!.push(r);
  let best: Lot | undefined;
  for (const l of b.lots!) if (fits(l, r) && acct(state, l.pid) && (!best || l.price < best.price || (l.price === best.price && l.t < best.t))) best = l;
  if (best) fillReq(state, env, b, r, best, best.price);
  else toast(env, 'toast.lot_req', { item: cmd.item, price: cmd.price }, pid);
  return 'ok';
}

/** IQ4c: withdraw one's own buy request: the whole escrow comes back. */
export function lotReqCancel(state: GameState, env: Env, cmd: Extract<LotCommand, { type: 'lotReqCancel' }>): LotResult {
  const pid = state.activeId;
  const b = lotBook(state);
  const r = b.lotReqs!.find((x) => x.id === cmd.id);
  if (!r) return txSeen(state, cmd.txId) ? 'dup' : 'bad';
  if (r.pid !== pid) return 'bad';
  if (!claimTx(state, cmd.txId)) return 'dup';
  state.coins += r.esc;
  r.esc = 0;
  b.lotReqs!.splice(b.lotReqs!.indexOf(r), 1);
  toast(env, 'toast.order_cancelled', undefined, pid);
  return 'ok';
}

/** IQ4c: ★ / un-★ an item for the active member (durable items only, at most WATCH_MAX). */
export function lotWatch(state: GameState, _env: Env, cmd: Extract<LotCommand, { type: 'lotWatch' }>): LotResult {
  if (typeof cmd.item !== 'string' || !isDurable(cmd.item)) return 'bad';
  const b = lotBook(state);
  const list = (b.watch![state.activeId] ??= []);
  const i = list.indexOf(cmd.item);
  if (cmd.on && i < 0) {
    if (list.length >= WATCH_MAX) return 'limit';
    list.push(cmd.item);
  } else if (!cmd.on && i >= 0) list.splice(i, 1);
  if (!list.length) delete b.watch![state.activeId];
  return 'ok';
}

/** Take one's own lot off the book: the item goes to the seller's gear box at that hub. */
export function lotCancel(state: GameState, env: Env, cmd: Extract<LotCommand, { type: 'lotCancel' }>): LotResult {
  const pid = state.activeId;
  const b = lotBook(state);
  const lot = b.lots!.find((l) => l.id === cmd.id);
  if (!lot) return txSeen(state, cmd.txId) ? 'dup' : 'bad';
  if (lot.pid !== pid) return 'bad';
  if (!claimTx(state, cmd.txId)) return 'dup';
  b.lots!.splice(b.lots!.indexOf(lot), 1);
  toBox(b, pid, lot.v, lot.row);
  toast(env, 'toast.order_cancelled', undefined, pid);
  return 'ok';
}

/** Move the member's gear waiting at this hub into the bag (what does not fit stays in the box). */
export function lotClaim(state: GameState, env: Env, cmd: Extract<LotCommand, { type: 'lotClaim' }>): LotResult {
  const pid = state.activeId;
  const b = lotBook(state);
  const box = b.lotBox![pid]?.[cmd.villageId];
  if (!Array.isArray(box) || !box.length) return 'bad';
  if (!nearHub(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (!claimTx(state, cmd.txId)) return 'dup';
  const cap = env.bagCap?.() ?? Infinity;
  const keep: InvStack[] = [];
  for (const row of box) {
    if (state.inventory.length >= cap || !putUnique(state.inventory, row)) keep.push(row);
  }
  if (keep.length) b.lotBox![pid]![cmd.villageId] = keep;
  else delete b.lotBox![pid]![cmd.villageId];
  if (!Object.keys(b.lotBox![pid]!).length) delete b.lotBox![pid];
  toast(env, keep.length ? 'toast.bag_full' : 'toast.order_claimed', undefined, pid);
  return keep.length ? 'full' : 'ok';
}

/** World tick (from tickBook): expired lots go back to the seller's gear box at the hub. */
export function tickLots(state: GameState, env: Env): void {
  const b = (state.market as { book?: LotBook } | undefined)?.book;
  if (b?.lotReqs?.length) tickReqs(state, env, b);
  if (!b?.lots?.length) return;
  for (const l of [...b.lots]) {
    if (l.exp > state.simTime) continue;
    b.lots.splice(b.lots.indexOf(l), 1);
    b.lotBox ??= {};
    toBox(b, l.pid, l.v, l.row);
    toast(env, 'toast.order_expired', undefined, l.pid);
  }
}
function tickReqs(state: GameState, env: Env, b: LotBook): void {
  for (const r of [...(b.lotReqs ?? [])]) {
    if (r.exp > state.simTime) continue;
    const a = acct(state, r.pid);
    if (a) a.coins += r.esc; // no account any more: the escrow stays on the request (still counted), nothing is lost
    else continue;
    r.esc = 0;
    b.lotReqs!.splice(b.lotReqs!.indexOf(r), 1);
    toast(env, 'toast.order_expired', undefined, r.pid);
  }
}

/** UI read: lots at a hub (cheapest first per item), the member's gear box there, and recent lot prices. */
export function lotsView(state: GameState, pid: string, v: string) {
  const b = (state.market as { book?: LotBook } | undefined)?.book;
  const lots = (b?.lots ?? [])
    .filter((l) => l.v === v)
    .slice()
    .sort((a, c) => (a.row.id < c.row.id ? -1 : a.row.id > c.row.id ? 1 : a.price - c.price || (a.id < c.id ? -1 : 1)))
    .map((l) => ({ id: l.id, item: l.row.id as string, g: l.row.g ?? 0, dur: l.row.dur, by: l.row.by, price: l.price, fee: feeOn(l.price), mine: l.pid === pid, left: Math.max(0, l.exp - state.simTime) }));
  return {
    lots,
    box: (b?.lotBox?.[pid]?.[v] ?? []).map((r) => ({ uid: r.uid!, item: r.id as string, g: r.g ?? 0, dur: r.dur })),
    recent: (b?.lotFills ?? []).filter((f) => f.v === v).slice(-6).reverse(),
    listable: state.inventory.filter((r) => r.uid !== undefined).map((r) => ({ uid: r.uid!, item: r.id as string, g: r.g ?? 0, dur: r.dur })),
    /** IQ4c: buy requests at this hub (highest price first) and the member's ★ list. */
    reqs: (b?.lotReqs ?? [])
      .filter((r) => r.v === v)
      .slice()
      .sort((a, c) => c.price - a.price || a.t - c.t)
      .map((r) => ({ id: r.id, item: r.item, minG: r.minG, price: r.price, mine: r.pid === pid, left: Math.max(0, r.exp - state.simTime) })),
    watch: Array.isArray(b?.watch?.[pid]) ? [...b!.watch![pid]!] : [],
  };
}
