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
 *
 * G-5 tiers: Stall → Shop → Emporium (`shopUpgrade`, SHOP_TIERS): more shelf rows, more villagers walking in, from farther away.
 * G-5b shopkeeper (`shopHire` / `shopFire`): a villager stands at a Shop / Emporium; ×1.5 walk-ins for a 10 % share of them.
 */
import type { GameEvent, GameState, InvStack, NpcState, PlacedBuild } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addGradedStack, addItem, plainTotal, putUnique, takePlain } from './inventory.ts';
import { CONTAINER_REACH, isContainer, slotsOf, storeOf } from './container.ts';
import { apprenticeOf, counterXp, standerOf } from './shop-work.ts'; // ==== LEAD ==== G-5c
import { headlineTitle } from './guild-titles.ts';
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
  /** G-5b: the hired shopkeeper (a village NPC id), if any. */
  keeper?: string;
  /** G-5c: a family member standing at the counter (member id); valid only while he is online and close (shop-work.ts standerOf). */
  stand?: string;
  /** G-7: a child learning beside the adult at the counter (apprentice). */
  app?: string;
  /** G-9: the shop's book (what came in, what went out), for the Ledger screen. Counters only; the coins themselves are elsewhere. */
  book?: ShopBook;
}
/** G-9 ledger counters of one shop, since it opened (or since G-9 for older shops). */
export interface ShopBook {
  /** Coins villagers paid into the till / units they took. */
  npc: number;
  npcN: number;
  /** Coins other members paid / units they bought. */
  fam: number;
  famN: number;
  /** The shopkeeper's share (stayed with his village). */
  cut: number;
  /** Coins paid for upgrades and the materials used. */
  up: number;
  upMat: Record<string, number>;
  /** Units sold per item id (plain id; graded / unique goods count under their item id). */
  items: Record<string, number>;
}
const bookOf = (shop: Shop): ShopBook => (shop.book ??= { npc: 0, npcN: 0, fam: 0, famN: 0, cut: 0, up: 0, upMat: {}, items: {} });
const tally = (shop: Shop, item: string, n: number) => {
  const b = bookOf(shop);
  b.items[item] = (b.items[item] ?? 0) + n;
};
/** `shopLvl` (G-5): the upgrade level of the building's shelves (0 stall, 1 shop, 2 emporium). It belongs to the BUILDING, so it
 *  stays when the stall is closed and comes back when it is reopened (the shelves were paid for). */
export type ShopBuild = PlacedBuild & { shop?: Shop; shopLvl?: number };

/**
 * G-5 shop tiers (owner decision 2026-12-08: the tier is the shop's own upgrade level, and each upgrade also needs the owner's
 * profession rank; no rent — the sinks are materials and the upgrade itself). Paid up front, no debt: the materials leave the
 * owner's bag, the coins go to the nearby village's treasury (its carpenters build the shelves; nothing is minted or burned).
 *  - slots: shelf rows (container cap), foot: how many villagers walk in (×), range: how far from a village they still come.
 */
export interface ShopTier {
  key: 'stall' | 'shop' | 'emporium';
  slots: number;
  foot: number;
  range: number;
  /** The owner's best profession rank needed to build this tier (I8 ranks 0..5: 2 = Journeyman, 4 = Master). */
  rank: number;
  cost: Readonly<Record<string, number>>;
  coins: number;
}
export const SHOP_TIERS: readonly ShopTier[] = [
  { key: 'stall', slots: 12, foot: 1, range: 60, rank: 0, cost: {}, coins: 0 },
  { key: 'shop', slots: 16, foot: 1.5, range: 90, rank: 2, cost: { plank: 30, stone: 10, rope: 6 }, coins: 60 },
  { key: 'emporium', slots: 20, foot: 2, range: 120, rank: 4, cost: { plank: 40, brick: 20, iron_rod: 6, cloth: 4 }, coins: 150 },
];
export const SHOP_MAX_TIER = SHOP_TIERS.length - 1;
/**
 * G-5b shopkeeper: an adult of the nearby village (E09 crew rules: never a child, an elder or a guard; not on a player's
 * errand, not knocked out, not hostile) stands at a Shop or an Emporium. More villagers stop (`KEEPER_FOOT`); his wage is a share
 * of what villagers pay (`KEEPER_CUT`), which simply stays with his village (his household): the till never pays out more
 * than it took in, a child cannot go into debt, nothing is minted. Not on a plain stall (a Shop needs a counter to stand at).
 */
export const KEEPER_FOOT = 1.5;
export const KEEPER_CUT = 0.1;
export const KEEPER_MIN_TIER = 1;
/** Who is asked first (traders know the trade); anyone else adult and free after them, by NPC id (deterministic). */
const KEEPER_PREF = ['trader', 'porter', 'farmer', 'fisher', 'forager', 'builder', 'hunter', 'lumberjack', 'mason'];
type KeeperNpc = NpcState & { shopKeep?: string };
const freeAdult = (n: NpcState): boolean =>
  n.role !== 'child' && n.role !== 'elder' && KEEPER_PREF.includes(n.profession) && !(n.hiredT > 0) && !(n.knockedOutT > 0) && !n.hostile;
export const tierOf = (b: PlacedBuild | undefined): number => Math.max(0, Math.min(SHOP_MAX_TIER, Math.floor(Number((b as ShopBuild | undefined)?.shopLvl) || 0)));
/** The owner's rank that counts for a shop: their best profession (anyone learns everything, no calling choice). */
export const ownerRank = (state: GameState, pid: string): number => headlineTitle(state, pid)?.rank ?? 0;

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
  | { type: 'shopUpgrade'; uid: string; txId?: string }
  | { type: 'shopHire'; uid: string; txId?: string }
  | { type: 'shopFire'; uid: string; txId?: string }
  | { type: 'shopClose'; uid: string; txId?: string }
  | { type: 'shopRename'; uid: string; name: string }
  | { type: 'shopPrice'; uid: string; item: string; g?: number; itemUid?: string; price: number }
  | { type: 'shopBuy'; uid: string; item: string; qty: number; price: number; g?: number; itemUid?: string; txId?: string }
  | { type: 'shopTill'; uid: string; txId?: string };
export type ShopResult = 'ok' | 'dup' | 'bad' | 'far' | 'denied' | 'self' | 'need' | 'stale' | 'full' | 'limit' | 'empty' | 'rank' | 'max' | 'novillage' | 'tier' | 'nobody' | 'has';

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
  release(state, b); // G-5b: the keeper goes home with the closed shop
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
  bookOf(b.shop).fam += total; // G-9
  bookOf(b.shop).famN += cmd.qty;
  tally(b.shop, row.id, cmd.qty);
  counterXp(state, env, b, row.id, cmd.qty, pid); // G-5c / G-7: a family buyer served by the member (and apprentice) at the counter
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

/** What the next upgrade needs and what the owner has (read model for the window; `null` at the top tier). */
export function upgradeQuote(state: GameState, b: PlacedBuild, pid: string) {
  const lvl = tierOf(b);
  const next = SHOP_TIERS[lvl + 1];
  if (!next) return null;
  const inv = pid === state.activeId ? state.inventory : ((state.slices?.[pid] as unknown as GameState | undefined)?.inventory ?? []);
  const coins = pid === state.activeId ? state.coins : ((state.slices?.[pid] as unknown as GameState | undefined)?.coins ?? 0);
  const rank = ownerRank(state, pid);
  const items = Object.entries(next.cost).map(([item, need]) => ({ item, need, have: plainTotal(inv, item) }));
  const village = villageFor(state, b);
  const ok = rank >= next.rank && coins >= next.coins && items.every((x) => x.have >= x.need) && !!village;
  return { tier: lvl + 1, key: next.key, rank: next.rank, haveRank: rank, coins: next.coins, haveCoins: coins, items, village, ok };
}

/** G-5: build the next tier of the owner's open stall: profession rank gate, materials from the bag, coins to the village treasury. */
export function shopUpgrade(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopUpgrade' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b?.shop || !state.players[pid]) return 'bad';
  if (!ownerOf(b, pid)) return 'denied';
  if (!reach(state, b)) return 'far';
  if (txSeen(state, cmd.txId)) return 'dup';
  const q = upgradeQuote(state, b, pid);
  if (!q) return 'max';
  if (q.haveRank < q.rank) {
    toast(env, `toast.shop_rank_${q.rank}`, undefined, pid); // shop_rank_2 (Journeyman) / shop_rank_4 (Master)
    return 'rank';
  }
  const m = q.village ? villageMarket(state, q.village) : null;
  if (!m) {
    toast(env, 'toast.shop_novillage', undefined, pid);
    return 'novillage';
  }
  if (q.haveCoins < q.coins || q.items.some((x) => x.have < x.need)) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  for (const x of q.items) takePlain(state.inventory, x.item, x.need);
  state.coins -= q.coins;
  m.stock.coins += q.coins; // the village's carpenters built the shelves
  b.shopLvl = q.tier;
  const bk = bookOf(b.shop); // G-9
  bk.up += q.coins;
  for (const x of q.items) bk.upMat[x.item] = (bk.upMat[x.item] ?? 0) + x.need;
  logChange(state, pid, 'shopUpgrade', b.id, SHOP_TIERS[q.tier]!.key);
  toast(env, `toast.shop_up_${SHOP_TIERS[q.tier]!.key}`, { slots: slotsOf(b) }, pid);
  return 'ok';
}

/** The villager who would take the job at this shop now (null: nobody free). Busy keepers of other shops are skipped. */
export function keeperCandidate(state: GameState, b: PlacedBuild): NpcState | null {
  const vid = villageFor(state, b);
  if (!vid) return null;
  const pool = state.npcs.filter((n) => n.villageId === vid && freeAdult(n) && !(n as KeeperNpc).shopKeep);
  pool.sort((a, c) => KEEPER_PREF.indexOf(a.profession) - KEEPER_PREF.indexOf(c.profession) || (a.id < c.id ? -1 : a.id > c.id ? 1 : 0));
  return pool[0] ?? null;
}

/** G-5b: hire a shopkeeper (owner, at a Shop or Emporium, nobody hired yet, someone free in the village). */
export function shopHire(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopHire' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b?.shop || !state.players[pid]) return 'bad';
  if (!ownerOf(b, pid)) return 'denied';
  if (!reach(state, b)) return 'far';
  if (txSeen(state, cmd.txId)) return 'dup';
  if (tierOf(b) < KEEPER_MIN_TIER) {
    toast(env, 'toast.shop_keeper_tier', undefined, pid);
    return 'tier';
  }
  if (b.shop.keeper && state.npcs.some((n) => n.id === b.shop!.keeper)) return 'has';
  const n = keeperCandidate(state, b);
  if (!n) {
    toast(env, 'toast.shop_keeper_none', undefined, pid);
    return 'nobody';
  }
  claimTx(state, cmd.txId);
  b.shop.keeper = n.id;
  (n as KeeperNpc).shopKeep = b.uid;
  logChange(state, pid, 'shopHire', b.id, n.id);
  toast(env, 'toast.shop_keeper_hired', undefined, pid);
  return 'ok';
}

/** G-5b: let the shopkeeper go home (owner, at the shop). */
export function shopFire(state: GameState, env: Env, cmd: Extract<ShopCommand, { type: 'shopFire' }>): ShopResult {
  const pid = state.activeId;
  const b = stallAt(state, cmd.uid);
  if (!b?.shop?.keeper) return 'bad';
  if (!ownerOf(b, pid)) return 'denied';
  if (!reach(state, b)) return 'far';
  if (!claimTx(state, cmd.txId)) return 'dup';
  release(state, b);
  toast(env, 'toast.shop_keeper_fired', undefined, pid);
  return 'ok';
}

/** The keeper goes home: back to his village life (the village sim picks him up again). */
function release(state: GameState, b: ShopBuild): void {
  const id = b.shop?.keeper;
  if (b.shop) delete b.shop.keeper;
  const n = id ? (state.npcs.find((x) => x.id === id) as KeeperNpc | undefined) : undefined;
  if (n && n.shopKeep === b.uid) {
    delete n.shopKeep;
    n.tx = n.homeX;
    n.tz = n.homeZ;
    n.anim = 'idle';
  }
}

/**
 * Keepers stay valid: a keeper who is gone, knocked out, hostile, on a player's errand, or whose shop closed / fell below a Shop /
 * lost its village leaves the job (one toast to the owner). Every NPC flag points at a shop that really employs him.
 */
function keepKeepers(state: GameState, env: Env): void {
  const employs = new Map<string, string>(); // npc id → shop uid
  for (const b of state.builds as ShopBuild[]) {
    const id = b.shop?.keeper;
    if (!id) continue;
    const n = state.npcs.find((x) => x.id === id) as KeeperNpc | undefined;
    const ok = !!n && tierOf(b) >= KEEPER_MIN_TIER && !(n.knockedOutT > 0) && !n.hostile && !(n.hiredT > 0) && n.villageId === villageFor(state, b) && !employs.has(id) && (n.shopKeep === undefined || n.shopKeep === b.uid);
    if (!ok) {
      release(state, b);
      if (b.owner) toast(env, 'toast.shop_keeper_left', undefined, b.owner);
      continue;
    }
    n.shopKeep = b.uid;
    employs.set(id, b.uid);
  }
  for (const n of state.npcs as KeeperNpc[]) if (n.shopKeep !== undefined && employs.get(n.id) !== n.shopKeep) delete n.shopKeep;
}

/**
 * The most a village pays a stall for one unit now: never above the catalog price AND never above what the village itself
 * would charge for that good at its counter (so buying at the counter and reselling to a stall cannot make coins).
 */
export const npcCeiling = (m: VillageMarket, key: TradeKey): number => Math.max(1, Math.min(fairPrice(STOCK_ITEM[key]), Math.floor(buyQuote(m, key, 1))));

/** The village whose people can reach this stall (nearest market whose circle + the tier's range — NPC_RANGE for a plain stall — covers it), or null. */
function villageFor(state: GameState, b: PlacedBuild): string | null {
  let best: string | null = null;
  let bd = Infinity;
  for (const v of state.villages) {
    const d = Math.hypot(v.center.x - b.x, v.center.z - b.z);
    if (d <= v.radius + SHOP_TIERS[tierOf(b)]!.range && d < bd) {
      bd = d;
      best = v.id;
    }
  }
  return best;
}

/** World tick: walk-in villagers buy the village trade goods from every open stall. Pure arithmetic on sim time. */
export function tickShops(state: GameState, env: Env): void {
  keepKeepers(state, env); // G-5b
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
    const stander = standerOf(state, b); // ==== LEAD ==== G-5c a member at the counter calls villagers in like a keeper and learns the trade
    const foot = SHOP_TIERS[tierOf(b)]!.foot * (shop.keeper || stander ? KEEPER_FOOT : 1); // G-5: a bigger shop draws more villagers; G-5b: a keeper calls them in
    const cutOf = (paid: number): number => (shop.keeper ? Math.floor(paid * KEEPER_CUT) : 0); // G-5b wage: stays with his village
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
      let acc = (shop.acc[item] ?? 0) + ((1 + (1 - ratio)) * dt * foot) / NPC_PERIOD;
      const room = Math.max(0, Math.floor(m.cap - (m.stock[key] ?? 0)));
      const afford = Math.floor(m.stock.coins / price);
      const n = Math.min(Math.floor(acc), row.qty, room, afford);
      if (n > 0) {
        row.qty -= n;
        if (row.qty <= 0) storeOf(b).slots.splice(storeOf(b).slots.indexOf(row), 1);
        const cut = cutOf(n * price);
        m.stock[key] += n;
        m.stock.coins -= n * price - cut;
        shop.till += n * price - cut;
        shop.sold += n;
        coins += n * price - cut;
        units += n;
        acc -= n;
        const bk = bookOf(shop); // G-9
        bk.npc += n * price - cut;
        bk.npcN += n;
        bk.cut += cut;
        tally(shop, item, n);
        if (stander) counterXp(state, env, b, item, n); // G-5c / G-7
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
      let acc = (shop.acc[row.id] ?? 0) + ((1 + (1 - ratio)) * dt * foot) / NPC_PERIOD;
      const n = Math.min(Math.floor(acc), row.qty, w.qty - w.got, Math.floor(m.stock.coins / price));
      if (n > 0) {
        row.qty -= n;
        if (row.qty <= 0) storeOf(b).slots.splice(storeOf(b).slots.indexOf(row), 1);
        const cut = cutOf(n * price);
        m.stock.coins -= n * price - cut;
        shop.till += n * price - cut;
        shop.sold += n;
        coins += n * price - cut;
        units += n;
        acc -= n;
        needFill(state, m.id, row.id, n);
        const bk = bookOf(shop); // G-9
        bk.npc += n * price - cut;
        bk.npcN += n;
        bk.cut += cut;
        tally(shop, row.id, n);
        if (stander) counterXp(state, env, b, row.id, n); // G-5c / G-7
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
  const lvl = tierOf(b);
  const t = SHOP_TIERS[lvl]!;
  return { uid, name: shop.name, mine, owner: b.owner ?? '', till: mine ? shop.till : 0, sold: shop.sold, rows, village: villageFor(state, b), tier: lvl, tierKey: t.key, slots: slotsOf(b), foot: t.foot * (shop.keeper ? KEEPER_FOOT : 1), upgrade: mine ? upgradeQuote(state, b, pid) : null,
    keeper: shop.keeper ? { id: shop.keeper, profession: state.npcs.find((n) => n.id === shop.keeper)?.profession ?? '' } : null,
    stand: standerOf(state, b), // G-5c: the member at the counter now (or null)
    app: apprenticeOf(state, b), // G-7: the child learning beside him (or null)
    canHire: mine && !shop.keeper && lvl >= KEEPER_MIN_TIER ? !!keeperCandidate(state, b) : false };
}

/**
 * G-9 — the one-tap LEDGER for the family brand: every shop a member owns, in plain words. Income (villagers, family), costs
 * (shopkeeper's share, upgrades and their materials), what sold best, coins waiting in the tills. Read-only.
 */
export function shopLedger(state: GameState, pid: string) {
  const shops = shopsOf(state, pid);
  const sum = { npc: 0, npcN: 0, fam: 0, famN: 0, cut: 0, up: 0, till: 0, sold: 0 };
  const upMat: Record<string, number> = {};
  const items: Record<string, number> = {};
  const rows = shops.map((b) => {
    const sh = b.shop!;
    const bk = sh.book ?? { npc: 0, npcN: 0, fam: 0, famN: 0, cut: 0, up: 0, upMat: {}, items: {} };
    sum.npc += bk.npc;
    sum.npcN += bk.npcN;
    sum.fam += bk.fam;
    sum.famN += bk.famN;
    sum.cut += bk.cut;
    sum.up += bk.up;
    sum.till += sh.till;
    sum.sold += sh.sold;
    for (const [k, v] of Object.entries(bk.upMat)) upMat[k] = (upMat[k] ?? 0) + v;
    for (const [k, v] of Object.entries(bk.items)) items[k] = (items[k] ?? 0) + v;
    return { uid: b.uid, name: sh.name, tier: tierOf(b), till: sh.till, sold: sh.sold, income: bk.npc + bk.fam, keeper: !!sh.keeper, village: villageFor(state, b) };
  });
  const top = Object.entries(items)
    .sort((a, c) => c[1] - a[1] || (a[0] < c[0] ? -1 : 1))
    .slice(0, 3)
    .map(([item, n]) => ({ item, n }));
  /** Before G-9 a shop kept only `sold`: units sold before the book started are shown as "earlier". */
  const earlier = Math.max(0, sum.sold - sum.npcN - sum.famN);
  return { shops: rows, income: sum.npc + sum.fam, ...sum, upMat, top, earlier, net: sum.npc + sum.fam - sum.up };
}
