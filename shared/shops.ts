/**
 * LEAD G-3 (docs/design/GUILD-ECONOMY-1.md) — PLAYER STALLS. A stall is a crate the owner built (same building rules and
 * materials as everybody; no rent — owner decision 2026-12-08) that has been opened for business: `PlacedBuild.shop`.
 * The shelf is the crate's own contents (`store.slots`, already in the ledger); the shop adds a name, the owner's prices
 * (only inside a band around the catalog price), a TILL of coins and a sales counter. Anybody — a child included — may
 * open one (owner decision: children may own a stall).
 *
 *  - shopOpen / shopClose / shopRename / shopPrice : owner only, at the stall.
 *  - shopBuy {uid, item, qty, price}               : any other member, at the stall. The price the buyer saw must still be the price
 *    (a repriced shelf answers `stale`, nothing moves). Coins go to the till, goods to the bag (bag-full safe).
 *  - shopTill                                      : the owner takes the coins in person (nothing teleports).
 *  - tickShops (world tick)                        : villagers walk by. A nearby village buys the seven village trade goods at up to
 *    the catalog price, paid from ITS OWN treasury and added to ITS OWN stock (nothing is minted, nothing is deleted); the
 *    sales run on sim time so a stall keeps selling while the owner is offline (catch-up ≤ MAX_CATCHUP per tick, pure arithmetic,
 *    no randomness). Never above the catalog price nor above what the village's own counter charges for that good (npcCeiling), so
 *    buying at the counter to resell to a stall cannot make coins.
 *
 * Plain goods only in v1 (graded / unique pieces wait for G-3b). Saved with the build, counted by the ledger (`shop:<uid>` coins).
 */
import type { GameEvent, GameState, InvStack, PlacedBuild } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addGradedStack, addItem, putUnique } from './inventory.ts';
import { CONTAINER_REACH, isContainer, storeOf } from './container.ts';
import { can, logChange } from './rights.ts';
import { itemPrice } from './economy.ts';
import { GRADE_VALUE, condShare } from './resale.ts';
import { needFill, needOf } from './village-needs.ts';
import { STOCK_ITEM, TRADE_KEYS, buyQuote, claimTx, txSeen, villageMarket, type TradeKey, type VillageMarket } from './market.ts';

export interface Shop {
  name: string;
  /** Owner's price per item id; a missing item sells at the catalog price. */
  prices: Record<string, number>;
  /** Coins from sales, waiting for the owner (claimed with shopTill). */
  till: number;
  /** Units sold, ever (for the owner's ledger). */
  sold: number;
  /** Fractional walk-in demand per item (deterministic: no random numbers). */
  acc: Record<string, number>;
  /** Sim time of the last tick (catch-up clock). */
  t: number;
}
export type ShopBuild = PlacedBuild & { shop?: Shop };

export const SHOP_MAX_PER_MEMBER = 3;
export const SHOP_NAME_MAX = 24;
export const SHOP_PRICE_LO = 0.5;
export const SHOP_PRICE_HI = 2;
export const SHOP_PRICE_MAX = 9999;
/** One villager per item per NPC_PERIOD at the catalog price, more when cheaper (up to ×1.5 at half price). */
export const NPC_PERIOD = 90;
/** A village's people reach a stall at most this far outside its market radius. */
export const NPC_RANGE = 60;
export const MAX_CATCHUP = 3600;

export type ShopCommand =
  | { type: 'shopOpen'; uid: string; name?: string; txId?: string }
  | { type: 'shopClose'; uid: string; txId?: string }
  | { type: 'shopRename'; uid: string; name: string }
  | { type: 'shopPrice'; uid: string; item: string; g?: number; itemUid?: string; price: number }
  | { type: 'shopBuy'; uid: string; item: string; qty: number; price: number; g?: number; itemUid?: string; txId?: string }
  | { type: 'shopTill'; uid: string; txId?: string };
export type ShopResult = 'ok' | 'dup' | 'bad' | 'far' | 'denied' | 'self' | 'need' | 'stale' | 'full' | 'limit' | 'empty';

interface Env {
  events: GameEvent[];
  bagCap?: () => number;
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
const plainRow = (r: InvStack) => r.uid === undefined && r.g === undefined && r.dur === undefined;
const cleanName = (s: unknown): string => (typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, SHOP_NAME_MAX) : '');

export const shopOf = (b: PlacedBuild | undefined): Shop | undefined => (b as ShopBuild | undefined)?.shop;

/** The catalog ("fair") price of one plain unit, whole coins, at least 1. */
export const fairPrice = (item: string): number => Math.max(1, Math.round(itemPrice(item)));
/** Lowest / highest price around a fair price (anti-grief: no 1-coin dumping, no 9999-coin traps). */
const bandOf = (f: number): { lo: number; hi: number } => ({ lo: Math.max(1, Math.ceil(f * SHOP_PRICE_LO)), hi: Math.max(1, Math.round(f * SHOP_PRICE_HI)) });
export const priceBand = (item: string): { lo: number; hi: number } => bandOf(fairPrice(item));

/** G-3b row kinds on the shelf: a plain stack, a graded stack (crops, g), or one unique piece (uid: tools, gear — keeps grade and wear). */
type Row = Pick<InvStack, 'id' | 'g' | 'dur' | 'uid' | 'sg'>;
const isUniq = (r: Row): boolean => r.uid !== undefined;
const isGradedStack = (r: Row): boolean => r.uid === undefined && r.g !== undefined && r.dur === undefined;
/** The price key of a shelf row: item id, `item@grade` for a graded stack, `u:<uid>` for a unique piece. */
export const rowKey = (r: Row): string => (isUniq(r) ? `u:${r.uid}` : isGradedStack(r) ? `${r.id}@${r.g}` : r.id);
/** One unit's catalog value: the plain price × the grade value × the condition share (a worn piece is worth less). */
export const rowFair = (r: Row): number => {
  const g = Math.max(0, Math.min(4, Math.floor(r.g ?? 0)));
  const cond = isUniq(r) ? condShare({ id: r.id, g, dur: r.dur, sg: r.sg }) : 1;
  return Math.max(1, Math.round(itemPrice(r.id) * (r.g === undefined ? 1 : GRADE_VALUE[g]!) * cond));
};
export const rowBand = (r: Row): { lo: number; hi: number } => bandOf(rowFair(r));
/** What one unit of this row costs on this shelf now (the owner's price clamped into the band, else the catalog value). */
export const rowPrice = (shop: Shop, r: Row): number => {
  const p = shop.prices[rowKey(r)];
  const { lo, hi } = rowBand(r);
  return typeof p === 'number' && Number.isFinite(p) ? Math.min(hi, Math.max(lo, Math.round(p))) : rowFair(r);
};
/** Plain goods (what villagers buy). */
export const shopPriceOf = (shop: Shop, item: string): number => rowPrice(shop, { id: item as ItemId });

/** The shelf row a command points at: a unique piece by uid, a graded stack by id + grade, else the plain stack. */
function pick(b: PlacedBuild, item: string, g: number | undefined, itemUid: string | undefined): InvStack | undefined {
  const slots = storeOf(b).slots;
  if (itemUid !== undefined) return slots.find((r) => r.uid === itemUid && r.id === item);
  if (g !== undefined) return slots.find((r) => r.id === item && isGradedStack(r) && r.g === g);
  return slots.find((r) => r.id === item && plainRow(r));
}

function stallAt(state: GameState, uid: string): ShopBuild | null {
  const b = state.builds.find((x) => x.uid === uid) as ShopBuild | undefined;
  return b && isContainer(b) ? b : null;
}
const reach = (state: GameState, b: PlacedBuild): boolean => Math.hypot(b.x - state.player.position.x, b.z - state.player.position.z) <= CONTAINER_REACH;
const ownerOf = (b: PlacedBuild, pid: string): boolean => !!b.owner && b.owner === pid;
export const shopsOf = (state: GameState, pid: string): ShopBuild[] => (state.builds as ShopBuild[]).filter((b) => b.shop && b.owner === pid);

export function shopOpen(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopOpen' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b || !state.players[pid]) return 'bad';
  if (!ownerOf(b, pid) || !can(state, pid, 'store_take', b)) return 'denied';
  if (b.shop) return 'bad';
  if (!reach(state, b)) return 'far';
  if (txSeen(state, cmd.txId)) return 'dup';
  if (shopsOf(state, pid).length >= SHOP_MAX_PER_MEMBER) {
    toast(env, 'toast.shop_limit', { n: SHOP_MAX_PER_MEMBER }, pid);
    return 'limit';
  }
  claimTx(state, cmd.txId);
  b.shop = { name: cleanName(cmd.name), prices: {}, till: 0, sold: 0, acc: {}, t: state.simTime };
  if (b.access === undefined || b.access === 'personal') b.access = 'family'; // the family may restock; customers buy through shopBuy
  logChange(state, pid, 'shopOpen', b.id);
  toast(env, 'toast.shop_opened', undefined, pid);
  return 'ok';
}

export function shopClose(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopClose' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b?.shop) return 'bad';
  if (!ownerOf(b, pid)) return 'denied';
  if (!reach(state, b)) return 'far';
  if (!claimTx(state, cmd.txId)) return 'dup';
  state.coins += b.shop.till; // the till always goes home with the owner
  delete b.shop;
  toast(env, 'toast.shop_closed', undefined, pid);
  return 'ok';
}

export function shopRename(state: GameState, cmd: Extract<ShopCommand, { type: 'shopRename' }>): ShopResult {
  const b = stallAt(state, cmd.uid);
  if (!b?.shop) return 'bad';
  if (!ownerOf(b, state.activeId)) return 'denied';
  const name = cleanName(cmd.name);
  if (!name) return 'bad';
  b.shop.name = name;
  return 'ok';
}

/** price 0 removes the override (back to the catalog value). A unique piece must be on the shelf; plain / graded rows may be priced before stocking. */
export function shopPrice(state: GameState, cmd: Extract<ShopCommand, { type: 'shopPrice' }>): ShopResult {
  const b = stallAt(state, cmd.uid);
  if (!b?.shop) return 'bad';
  if (!ownerOf(b, state.activeId)) return 'denied';
  if (!(cmd.item in ITEMS)) return 'bad';
  if (cmd.g !== undefined && !isInt(cmd.g, 0, 4)) return 'bad';
  const row: Row | undefined = cmd.itemUid !== undefined ? pick(b, cmd.item, undefined, cmd.itemUid) : { id: cmd.item as ItemId, ...(cmd.g !== undefined ? { g: cmd.g as 0 | 1 | 2 | 3 | 4 } : {}) };
  if (!row) return 'bad';
  const key = rowKey(row);
  if (cmd.price === 0) {
    delete b.shop.prices[key];
    return 'ok';
  }
  const { lo, hi } = rowBand(row);
  if (!isInt(cmd.price, lo, hi)) return 'bad';
  b.shop.prices[key] = cmd.price;
  return 'ok';
}

export function shopBuy(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopBuy' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b?.shop || !state.players[pid]) return 'bad';
  if (ownerOf(b, pid)) return 'self';
  if (!(cmd.item in ITEMS) || !isInt(cmd.qty, 1, 999)) return 'bad';
  if (cmd.g !== undefined && !isInt(cmd.g, 0, 4)) return 'bad';
  if (cmd.itemUid !== undefined && cmd.qty !== 1) return 'bad';
  if (!reach(state, b)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const row = pick(b, cmd.item, cmd.g, cmd.itemUid);
  if (!row || row.qty < cmd.qty) return 'empty';
  const price = rowPrice(b.shop, row);
  if (cmd.price !== price) {
    toast(env, 'toast.shop_stale', { coins: price }, pid);
    return 'stale';
  }
  const total = price * cmd.qty;
  if (state.coins < total) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  const cap = env.bagCap?.() ?? Infinity;
  const merges = isUniq(row) ? false : state.inventory.some((r) => r.id === row.id && (isGradedStack(row) ? isGradedStack(r) && r.g === row.g : plainRow(r)));
  if (!merges && state.inventory.length >= cap) {
    toast(env, 'toast.bag_full', undefined, pid);
    return 'full';
  }
  if (isUniq(row) && state.inventory.some((r) => r.uid === row.uid)) return 'bad'; // a duplicate uid must never enter the bag
  claimTx(state, cmd.txId);
  const slots = storeOf(b).slots;
  if (isUniq(row)) {
    slots.splice(slots.indexOf(row), 1);
    putUnique(state.inventory, row);
    delete b.shop.prices[rowKey(row)];
  } else {
    row.qty -= cmd.qty;
    if (row.qty <= 0) slots.splice(slots.indexOf(row), 1);
    if (isGradedStack(row)) addGradedStack(state.inventory, row.id, row.g as 0 | 1 | 2 | 3 | 4, cmd.qty);
    else addItem(state.inventory, cmd.item as ItemId, cmd.qty);
  }
  state.coins -= total;
  b.shop.till += total;
  b.shop.sold += cmd.qty;
  toast(env, 'toast.shop_bought', { n: cmd.qty, item: cmd.item, coins: total }, pid);
  if (b.owner) toast(env, 'toast.shop_sold', { n: cmd.qty, item: cmd.item, coins: total }, b.owner);
  return 'ok';
}

export function shopTill(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopTill' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b?.shop) return 'bad';
  if (!ownerOf(b, pid)) return 'denied';
  if (!reach(state, b)) return 'far';
  if (b.shop.till <= 0) return 'empty';
  if (!claimTx(state, cmd.txId)) return 'dup';
  const n = b.shop.till;
  state.coins += n;
  b.shop.till = 0;
  toast(env, 'toast.shop_till', { coins: n }, pid);
  return 'ok';
}

/**
 * The most a village pays a stall for one unit now: never above the catalog price AND never above what the village itself
 * would charge for that good at its counter (so buying at the counter and reselling to a stall cannot make coins).
 */
export const npcCeiling = (m: VillageMarket, key: TradeKey): number => Math.max(1, Math.min(fairPrice(STOCK_ITEM[key]), Math.floor(buyQuote(m, key, 1))));

/** The village whose people can reach this stall (nearest market whose circle + NPC_RANGE covers it), or null. */
function villageFor(state: GameState, b: PlacedBuild): string | null {
  let best: string | null = null;
  let bd = Infinity;
  for (const v of state.villages) {
    const d = Math.hypot(v.center.x - b.x, v.center.z - b.z);
    if (d <= v.radius + NPC_RANGE && d < bd) {
      bd = d;
      best = v.id;
    }
  }
  return best;
}

/** World tick: walk-in villagers buy the village trade goods from every open stall. Pure arithmetic on sim time. */
export function tickShops(state: GameState, env: Env): void {
  for (const b of state.builds as ShopBuild[]) {
    const shop = b.shop;
    if (!shop) continue;
    const dt = Math.min(MAX_CATCHUP, Math.max(0, state.simTime - (Number.isFinite(shop.t) ? shop.t : state.simTime)));
    shop.t = state.simTime;
    if (!(dt > 0)) continue;
    const vid = villageFor(state, b);
    const m = vid ? villageMarket(state, vid) : null;
    if (!m) continue;
    for (const k of Object.keys(shop.prices)) if (k.startsWith('u:') && !storeOf(b).slots.some((r) => r.uid === k.slice(2))) delete shop.prices[k]; // a piece left the shelf
    let coins = 0;
    let units = 0;
    for (const key of TRADE_KEYS as readonly TradeKey[]) {
      const item = STOCK_ITEM[key];
      const row = storeOf(b).slots.find((r) => r.id === item && plainRow(r));
      if (!row || row.qty <= 0) {
        delete shop.acc[item];
        continue;
      }
      const price = shopPriceOf(shop, item);
      const ceil = npcCeiling(m, key);
      const ratio = price / ceil;
      if (ratio > 1) {
        delete shop.acc[item]; // villagers never pay above the ceiling
        continue;
      }
      let acc = (shop.acc[item] ?? 0) + ((1 + (1 - ratio)) * dt) / NPC_PERIOD;
      const room = Math.max(0, Math.floor(m.cap - (m.stock[key] ?? 0)));
      const afford = Math.floor(m.stock.coins / price);
      const n = Math.min(Math.floor(acc), row.qty, room, afford);
      if (n > 0) {
        row.qty -= n;
        if (row.qty <= 0) storeOf(b).slots.splice(storeOf(b).slots.indexOf(row), 1);
        m.stock[key] += n;
        m.stock.coins -= n * price;
        shop.till += n * price;
        shop.sold += n;
        coins += n * price;
        units += n;
        acc -= n;
      }
      shop.acc[item] = Math.min(acc, 2); // a blocked shelf (empty treasury, full village) never saves up a burst
    }
    // G-4: the village also buys what it wishes for this period (non-trade goods too), at up to the wish price; used up by the village
    const tradeItems = Object.values(STOCK_ITEM) as string[];
    for (const row of [...storeOf(b).slots]) {
      if (!plainRow(row) || row.qty <= 0 || tradeItems.includes(row.id)) continue;
      const w = needOf(state, m.id, row.id);
      if (!w) {
        delete shop.acc[row.id];
        continue;
      }
      const price = shopPriceOf(shop, row.id);
      const ratio = price / w.pay;
      if (ratio > 1) {
        delete shop.acc[row.id];
        continue;
      }
      let acc = (shop.acc[row.id] ?? 0) + ((1 + (1 - ratio)) * dt) / NPC_PERIOD;
      const n = Math.min(Math.floor(acc), row.qty, w.qty - w.got, Math.floor(m.stock.coins / price));
      if (n > 0) {
        row.qty -= n;
        if (row.qty <= 0) storeOf(b).slots.splice(storeOf(b).slots.indexOf(row), 1);
        m.stock.coins -= n * price;
        shop.till += n * price;
        shop.sold += n;
        coins += n * price;
        units += n;
        acc -= n;
        needFill(state, m.id, row.id, n);
      }
      shop.acc[row.id] = Math.min(acc, 2);
    }
    if (units > 0 && b.owner) toast(env, 'toast.shop_walkin', { n: units, coins }, b.owner);
  }
}

/** What the nearby village would pay for one unit of this item right now (0 = the village does not buy it / no village near). */
export function npcMax(state: GameState, b: PlacedBuild, item: string): number {
  const key = (TRADE_KEYS as readonly TradeKey[]).find((k) => STOCK_ITEM[k] === item);
  const vid = villageFor(state, b);
  const m = vid ? villageMarket(state, vid) : null;
  if (!m) return 0;
  return key ? npcCeiling(m, key) : (needOf(state, m.id, item)?.pay ?? 0); // G-4: a wished-for good
}

/** Read model for the stall window: shelf rows with their price, the till, whether the viewer owns it. */
export function shopView(state: GameState, pid: string, uid: string) {
  const b = stallAt(state, uid);
  const shop = b?.shop;
  if (!b || !shop) return null;
  const mine = ownerOf(b, pid);
  const rows = storeOf(b).slots.map((r) => {
    const { lo, hi } = rowBand(r);
    const key = rowKey(r);
    return { k: key, item: r.id, ...(r.g !== undefined ? { g: r.g } : {}), ...(r.uid !== undefined ? { u: r.uid } : {}), row: { ...r }, qty: r.qty, price: rowPrice(shop, r), fair: rowFair(r), lo, hi, custom: shop.prices[key] !== undefined, npc: plainRow(r) ? npcMax(state, b, r.id) : 0 };
  });
  return { uid, name: shop.name, mine, owner: b.owner ?? '', till: mine ? shop.till : 0, sold: shop.sold, rows, village: villageFor(state, b) };
}
