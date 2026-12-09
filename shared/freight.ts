/**
 * ITEMS E11: freight between villages (courier contracts). No teleport: goods travel only in a real player's bag.
 *
 *  frPost    at village A: "carry N <item> from A to B for P coins". The pay AND the goods are escrowed at once; the poster
 *            may ask the hauler for a collateral (0 is fine inside a family) and may name the only member who may take it.
 *  frAccept  at A, by someone else: the hauler puts up the collateral (escrowed) and the goods go into the hauler's bag
 *            (real weight; bag-full safe). From now on the hauler has `dur` seconds of play time to deliver.
 *  frDeliver at B, by the hauler, with the goods in the bag: the goods go to the poster's box at B (the E10 work-order box,
 *            claim with woClaim), the hauler gets the pay and the collateral back.
 *  frCancel  by the poster, only while nobody took it: pay back, goods to the poster's box at A.
 *  expiry    (world tick, also offline): an offer nobody took closes like a cancel. A carry that is late closes in the poster's
 *            favour: pay back + the collateral; the hauler keeps the goods (nothing is ever deleted).
 *
 * Every coin and unit is always somewhere (ledger: escrow `fr:*`, boxes); no coins are created. Plain goods only for now:
 * durable / graded items keep their uid and travel through work orders or the family store. Saved with the world (`market.fr`).
 */
import type { GameEvent, GameState, InvStack } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addItem, plainTotal, takePlain } from './inventory.ts';
import { acct, claimTx, ensureMarket, MARKET_PAD, txSeen, villageMarket } from './market.ts';
import { isDurable } from './repair.ts';
import { woBoxPut } from './contracts.ts';
import { itemPrice } from './economy.ts';
import { unitWeight } from './weight.ts';
import { routeLength } from './world/route-length.ts';
import { CART_CAPACITY, CART_REACH, cargoCount } from './trade-route.ts';
import { courierDelivered } from './courier.ts'; // ==== LEAD ==== G-8b

export const FR_MAX_OPEN = 5; // open offers + carries posted by one member
export const FR_MAX_QTY = 999;
export const FR_MAX_PAY = 99_999;
export const FR_TTL = 86_400; // offer lifetime, sim seconds (play time)
export const FR_TTL_MIN = 600;
export const FR_TTL_MAX = 7 * 86_400;
export const FR_DUR = 3_600; // time to deliver once taken
export const FR_DUR_MIN = 300;
export const FR_DUR_MAX = 86_400;
/** Road length ≈ straight distance × this (a quote only; the hauler really walks). */
export const FR_ROAD = 1.25;
/** Suggested pay: coins per kg per 100 m of road (a quote; the poster sets the pay). */
export const FR_RATE = 0.05;
/** E11b: suggested time to deliver = FR_DUR_PAD + road metres / FR_WALK (a loaded walk with stops), clamped. */
export const FR_WALK = 1.5;
export const FR_DUR_PAD = 600;

export interface FreightJob {
  id: string;
  by: string;
  /** Only this member may take it. */
  to?: string;
  from: string;
  dest: string;
  item: string;
  qty: number;
  pay: number;
  /** Collateral the hauler must put up. */
  col: number;
  /** Coins held: the pay (until delivery / close) + the collateral once taken. */
  esc: number;
  /** Units still held at `from` (qty until taken, then 0: they are in the hauler's bag). */
  goods: number;
  hauler?: string;
  t: number;
  exp: number;
  dur: number;
  due?: number;
}
export interface FrState {
  seq: number;
  jobs: FreightJob[];
}

export type FrCommand =
  | { type: 'frPost'; from: string; dest: string; item: string; qty: number; pay: number; col?: number; to?: string; dur?: number; ttl?: number; txId?: string }
  | { type: 'frAccept'; id: string; cart?: boolean; txId?: string }
  | { type: 'frDeliver'; id: string; txId?: string }
  | { type: 'frCancel'; id: string; txId?: string };
export type FrResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'self' | 'full';

interface Env {
  events: GameEvent[];
  bagCap?: () => number;
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
const plainRow = (r: InvStack) => r.uid === undefined && r.g === undefined && r.dur === undefined;
const plainQty = (inv: InvStack[], id: string) => plainTotal(inv, id);

export function ensureFr(state: GameState): FrState {
  const mk = ensureMarket(state) as { fr?: FrState };
  const f = mk.fr;
  if (f && Array.isArray(f.jobs) && typeof f.seq === 'number') return f;
  mk.fr = { seq: Number.isFinite(f?.seq) ? f!.seq : 0, jobs: Array.isArray(f?.jobs) ? f!.jobs : [] };
  return mk.fr;
}

/** The (family) cart within reach of the active player. */
function cartNear(state: GameState) {
  const c = state.cart;
  if (!c) return null;
  const p = state.player.position;
  return Math.hypot(c.x - p.x, c.z - p.z) <= CART_REACH ? c : null;
}

function near(state: GameState, v: string): boolean {
  const m = villageMarket(state, v);
  if (!m) return false;
  const p = state.player.position;
  return Math.hypot(m.center.x - p.x, m.center.z - p.z) <= m.radius + MARKET_PAD;
}

/** A price hint for the post dialog: road metres, suggested pay and collateral (the goods' counter value). */
export function frQuote(state: GameState, from: string, dest: string, item: string, qty: number): { m: number; pay: number; col: number; dur: number; road: boolean } | null {
  const a = villageMarket(state, from);
  const b = villageMarket(state, dest);
  if (!a || !b || from === dest || !(qty >= 1)) return null;
  // E11b: real road metres over the trail graph in world v2 (WORLD routeLength); world v1 keeps straight × FR_ROAD
  const road = state.worldV === 2 ? routeLength(a.center, b.center) : null;
  const m = Math.round(road ?? Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z) * FR_ROAD);
  const kg = unitWeight(item) * qty;
  const dur = Math.max(FR_DUR_MIN, Math.min(FR_DUR_MAX, Math.ceil((FR_DUR_PAD + m / FR_WALK) / 60) * 60));
  return { m, pay: Math.max(1, Math.ceil((kg * m * FR_RATE) / 100)), col: Math.max(0, Math.ceil(itemPrice(item) * qty)), dur, road: road !== null };
}

export function frPost(state: GameState, env: Env, cmd: Extract<FrCommand, { type: 'frPost' }>): FrResult {
  const pid = state.activeId;
  if (!state.players[pid]) return 'bad';
  const col = cmd.col ?? 0;
  const dur = cmd.dur ?? FR_DUR;
  const ttl = cmd.ttl ?? FR_TTL;
  if (!(cmd.item in ITEMS) || cmd.item === 'trade_pack' || isDurable(cmd.item)) return 'bad';
  if (!isInt(cmd.qty, 1, FR_MAX_QTY) || !isInt(cmd.pay, 1, FR_MAX_PAY) || !isInt(col, 0, FR_MAX_PAY) || !isInt(dur, FR_DUR_MIN, FR_DUR_MAX) || !isInt(ttl, FR_TTL_MIN, FR_TTL_MAX)) return 'bad';
  if (cmd.from === cmd.dest || !villageMarket(state, cmd.from) || !villageMarket(state, cmd.dest)) return 'bad';
  if (cmd.to !== undefined && (cmd.to === pid || !state.players[cmd.to])) return 'bad';
  if (!near(state, cmd.from)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const f = ensureFr(state);
  if (f.jobs.filter((j) => j.by === pid).length >= FR_MAX_OPEN) {
    toast(env, 'toast.fr_limit', { n: FR_MAX_OPEN }, pid);
    return 'limit';
  }
  if (state.coins < cmd.pay || plainQty(state.inventory, cmd.item) < cmd.qty) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  if (!takePlain(state.inventory, cmd.item, cmd.qty)) return 'need';
  claimTx(state, cmd.txId);
  state.coins -= cmd.pay;
  f.seq += 1;
  const j: FreightJob = { id: `F${f.seq}`, by: pid, from: cmd.from, dest: cmd.dest, item: cmd.item, qty: cmd.qty, pay: cmd.pay, col, esc: cmd.pay, goods: cmd.qty, t: state.simTime, exp: state.simTime + ttl, dur };
  if (cmd.to !== undefined) j.to = cmd.to;
  f.jobs.push(j);
  toast(env, 'toast.fr_posted', { n: cmd.qty, item: cmd.item, coins: cmd.pay }, pid);
  return 'ok';
}

export function frAccept(state: GameState, env: Env, cmd: Extract<FrCommand, { type: 'frAccept' }>): FrResult {
  const pid = state.activeId;
  const f = ensureFr(state);
  const j = f.jobs.find((x) => x.id === cmd.id);
  if (!j || !state.players[pid] || j.hauler !== undefined) return 'bad';
  if (j.by === pid) return 'self';
  if (j.to !== undefined && j.to !== pid) return 'bad';
  if (!near(state, j.from)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  if (state.coins < j.col) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  // E11b: straight onto the family cart when asked and it stands next to the hauler with room for the whole load
  const cart = cmd.cart ? cartNear(state) : null;
  if (cmd.cart && (!cart || CART_CAPACITY - cargoCount(cart) < j.goods)) {
    toast(env, cart ? 'toast.cart_full' : 'toast.cart_far', undefined, pid);
    return 'full';
  }
  const cap = env.bagCap?.() ?? Infinity;
  if (!cart && !state.inventory.some((r) => r.id === j.item && plainRow(r)) && state.inventory.length >= cap) {
    toast(env, 'toast.bag_full', undefined, pid);
    return 'full';
  }
  claimTx(state, cmd.txId);
  state.coins -= j.col;
  j.esc += j.col;
  if (cart) {
    cart.cargo = cart.cargo ?? {};
    cart.cargo[j.item] = (cart.cargo[j.item] ?? 0) + j.goods;
  } else addItem(state.inventory, j.item as ItemId, j.goods);
  j.goods = 0;
  j.hauler = pid;
  j.due = state.simTime + j.dur;
  toast(env, 'toast.fr_accepted', { n: j.qty, item: j.item, min: Math.round(j.dur / 60) }, pid);
  toast(env, 'toast.fr_picked', { n: j.qty, item: j.item }, j.by);
  return 'ok';
}

export function frDeliver(state: GameState, env: Env, cmd: Extract<FrCommand, { type: 'frDeliver' }>): FrResult {
  const pid = state.activeId;
  const f = ensureFr(state);
  const j = f.jobs.find((x) => x.id === cmd.id);
  if (!j || j.hauler !== pid) return 'bad';
  if (!near(state, j.dest)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  // E11b: the load may be in the bag, on the cart next to the hauler, or split between them (bag first)
  const cart = cartNear(state);
  const inBag = plainQty(state.inventory, j.item);
  const onCart = cart?.cargo?.[j.item] ?? 0;
  if (inBag + onCart < j.qty) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  const fromBag = Math.min(inBag, j.qty);
  if (fromBag > 0 && !takePlain(state.inventory, j.item, fromBag)) return 'need';
  if (j.qty > fromBag) {
    const left = (cart!.cargo![j.item] ?? 0) - (j.qty - fromBag);
    if (left > 0) cart!.cargo![j.item] = left;
    else delete cart!.cargo![j.item];
  }
  claimTx(state, cmd.txId);
  woBoxPut(state, j.by, j.dest, j.item, j.qty);
  courierDelivered(state, env, pid, j.from, j.dest, j.qty, !!cart && j.qty > fromBag); // ==== LEAD ==== G-8b (cart bonus only when the cart really carried part of it)
  state.coins += j.esc;
  toast(env, 'toast.fr_paid', { coins: j.pay }, pid);
  toast(env, 'toast.fr_done', { n: j.qty, item: j.item }, j.by);
  j.esc = 0;
  f.jobs.splice(f.jobs.indexOf(j), 1);
  return 'ok';
}

/** Coins to a member (their slice while offline); a member who left for good finds them in their box at `v`. */
function payTo(state: GameState, pid: string, v: string, n: number): void {
  if (n <= 0) return;
  const a = acct(state, pid);
  if (a) a.coins += n;
  else woBoxPut(state, pid, v, 'coins', n);
}

/** Nobody took it: pay back, goods to the poster's box at `from`. */
function closeOpen(state: GameState, f: FrState, j: FreightJob): void {
  payTo(state, j.by, j.from, j.esc);
  if (j.goods > 0) woBoxPut(state, j.by, j.from, j.item, j.goods);
  j.esc = 0;
  j.goods = 0;
  f.jobs.splice(f.jobs.indexOf(j), 1);
}

export function frCancel(state: GameState, env: Env, cmd: Extract<FrCommand, { type: 'frCancel' }>): FrResult {
  const pid = state.activeId;
  const f = ensureFr(state);
  const j = f.jobs.find((x) => x.id === cmd.id && x.by === pid);
  if (!j || j.hauler !== undefined) return 'bad';
  if (!claimTx(state, cmd.txId)) return 'dup';
  closeOpen(state, f, j);
  toast(env, 'toast.fr_cancelled', undefined, pid);
  return 'ok';
}

/** World tick: expired offers close; late carries close in the poster's favour (pay back + collateral). */
export function tickFreight(state: GameState, env: Env): void {
  const f = (state.market as { fr?: FrState } | undefined)?.fr;
  if (!f?.jobs.length) return;
  for (const j of [...f.jobs]) {
    if (j.hauler === undefined) {
      if (state.simTime < j.exp) continue;
      closeOpen(state, f, j);
      toast(env, 'toast.fr_expired', { item: j.item }, j.by);
    } else if (state.simTime >= (j.due ?? Infinity)) {
      payTo(state, j.by, j.dest, j.esc);
      toast(env, 'toast.fr_late', { item: j.item, coins: j.col }, j.by);
      toast(env, 'toast.fr_late_hauler', { item: j.item, coins: j.col }, j.hauler);
      j.esc = 0;
      f.jobs.splice(f.jobs.indexOf(j), 1);
    }
  }
}

/** Read model for a board UI: offers leaving this village, what I carry (with time left) and what I posted. */
export function frView(state: GameState, pid: string, villageId: string) {
  const f = (state.market as { fr?: FrState } | undefined)?.fr;
  const jobs = f?.jobs ?? [];
  const a = acct(state, pid);
  const row = (j: FreightJob) => ({
    id: j.id,
    from: j.from,
    dest: j.dest,
    item: j.item,
    qty: j.qty,
    pay: j.pay,
    col: j.col,
    taken: j.hauler !== undefined,
    left: j.hauler !== undefined ? Math.max(0, Math.round((j.due ?? 0) - state.simTime)) : Math.max(0, Math.round(j.exp - state.simTime)),
    mine: j.by === pid,
    forMe: j.to === pid,
  });
  return {
    offers: jobs.filter((j) => j.from === villageId && j.hauler === undefined).map((j) => ({ ...row(j), canTake: j.by !== pid && (j.to === undefined || j.to === pid) && (a?.coins ?? 0) >= j.col })),
    carrying: jobs.filter((j) => j.hauler === pid).map((j) => ({ ...row(j), canDeliver: j.dest === villageId && plainQty(a?.inventory ?? [], j.item) >= j.qty })),
    posted: jobs.filter((j) => j.by === pid).map(row),
  };
}
