/** Village market pricing + 30-day economy helpers. */
import economyJson from '../data/economy.json';
import villagesJson from '../data/villages.json';
import type { VillageState, VillageStock, StockKey } from './villages/types.ts';
import { emptyStock } from './villages/types.ts';
import { basePrices, priceFor } from './villages/catalog.ts';
import { regionalMul, TRADER_WISH_BONUS } from './trade-route.ts';
import { MAX_MARKET_BONUS, SPREAD } from './market.ts';
import { RECIPES } from './data.ts'; // read only inside functions (market.ts imports this module back)

export type EconKey = keyof typeof economyJson.baseValue;

const BASE = economyJson.baseValue as Record<string, number>;
const REL = economyJson.relationMarkup;

export interface VillageSpec {
  id: string;
  profile: StockKey[];
  weak: StockKey[];
  name: { ru: string; en: string };
  notes: { ru: string; en: string };
  mapId?: string;
}

export const VILLAGE_SPECS: VillageSpec[] = villagesJson.villages as VillageSpec[];
export const PROFILE_MUL = villagesJson.profileMul;
export const WEAK_MUL = villagesJson.weakMul;

export function baseValueOf(key: string): number {
  return BASE[key] ?? 1;
}

export function specFor(id: string): VillageSpec | undefined {
  return VILLAGE_SPECS.find((v) => v.id === id);
}

export function productionMul(villageId: string, key: StockKey): number {
  const s = specFor(villageId);
  if (!s) return 1;
  if (s.profile.includes(key)) return PROFILE_MUL;
  if (s.weak.includes(key)) return WEAK_MUL;
  return 1;
}

/** Demand from project needs + low stock pressure. */
export function demandFor(v: VillageState, key: StockKey): number {
  const need = v.project?.need?.[key] ?? 0;
  const delivered = v.project?.delivered?.[key] ?? 0;
  const projectDemand = Math.max(0, need - delivered);
  const reserve = key === 'food' ? Math.max(8, v.population.length * 3) : 4;
  const stock = v.stock[key] ?? 0;
  const scarcity = stock < reserve ? (reserve - stock) * 1.5 : 0;
  return Math.max(0.5, projectDemand + scarcity + 1);
}

/**
 * E04: one coin catalog for every item id. The seven village trade keys use the counter base (villages/catalog.ts
 * basePrices, coins); every other item is its relative baseValue (data/economy.json, wood = 1) × COIN_PER_VALUE, anchored
 * so wood is the same 4 coins in both tables.
 */
export const COIN_PER_VALUE = 4;
const derived = new Map<string, number>();
export function itemPrice(id: string): number {
  const counter = (basePrices() as unknown as Record<string, number | undefined>)[id];
  if (counter !== undefined) return counter;
  if (BASE[id] !== undefined) return BASE[id]! * COIN_PER_VALUE;
  return recipePrice(id, new Set());
}
/** No listed price: the cheapest recipe's inputs per unit of output (cost price), 1 value unit when nothing makes it. */
function recipePrice(id: string, path: Set<string>): number {
  const hit = derived.get(id);
  if (hit !== undefined) return hit;
  let best = Infinity;
  if (!path.has(id)) {
    path.add(id);
    for (const r of RECIPES) {
      if (r.output !== id || !(r.qty > 0)) continue;
      let c = 0;
      for (const [k, n] of Object.entries(r.cost)) {
        const listed = (basePrices() as unknown as Record<string, number | undefined>)[k] ?? (BASE[k] !== undefined ? BASE[k]! * COIN_PER_VALUE : undefined);
        c += (listed ?? recipePrice(k, path)) * (n ?? 0);
      }
      if (c > 0) best = Math.min(best, c / r.qty);
    }
    path.delete(id);
  }
  const out = Number.isFinite(best) ? best : COIN_PER_VALUE;
  if (path.size === 0) derived.set(id, out);
  return out;
}

/** Crafted goods a village does not stock: it takes them at this share of the catalog price (anti buy → craft → sell loop). */
export const FENCE = 0.85;
/** E04: a barter is accepted when what the village gives is worth at most what it gets (was +25 %: with the relation
 *  discount an A → B → A barter cycle gained ~50 % per round). */
export const BARTER_FAIR = 1;

/** Relation as a price bonus, capped exactly like the counter's skill bonus (below the spread, so it cannot loop). */
export function relationBonus(relation: number): number {
  return Math.max(0, Math.min(MAX_MARKET_BONUS, (Math.max(0, Math.min(100, relation)) / 100) * REL));
}

/**
 * E04: coin value of `qty` units in a barter, priced exactly like the village counter (market.ts buyQuote / sellQuote,
 * unrounded): the same mid price per stock level, the same regional factor, the same spread, walked unit by unit, so a
 * barter can never beat buying and selling at the counter. `buy` = the village gives, `sell` = the village takes.
 */
export function offerValue(v: VillageState, key: string, qty: number, relation = 0, side: 'buy' | 'sell' = 'buy'): number {
  const n = Math.max(0, Math.floor(qty));
  const b = relationBonus(relation);
  const rawStock = (v.stock as unknown as Record<string, number | undefined>)[key];
  if (typeof rawStock !== 'number') {
    // Not stocked: the village never gives it; it takes it fenced at the catalog price.
    return side === 'sell' ? itemPrice(key) * FENCE * (1 - SPREAD) * (1 + b) * n : itemPrice(key) * (1 + SPREAD) * n;
  }
  const k = key as StockKey;
  const mid = (st: number) => priceFor({ ...v.stock, [k]: st }, k as never) * regionalMul(v.id, k);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += side === 'buy' ? mid(rawStock - 1 - i) : mid(rawStock + i);
  return side === 'buy' ? sum * (1 + SPREAD) * (1 - b) : sum * (1 - SPREAD) * (1 + b);
}

/** Coin price of one unit right now (the first unit of `offerValue`); what the barter panel shows per row. */
export function unitPrice(
  v: VillageState,
  key: string,
  relation = 0,
  side: 'buy' | 'sell' = 'buy',
): number {
  return Math.max(0.01, offerValue(v, key, 1, relation, side));
}

/** Village refuses to sell below 3-day food reserve + project needs. */
export function sellableAmount(v: VillageState, key: StockKey): number {
  const stock = v.stock[key] ?? 0;
  let reserve = 0;
  if (key === 'food') reserve += Math.max(6, v.population.length * 3);
  const need = v.project?.need?.[key] ?? 0;
  const delivered = v.project?.delivered?.[key] ?? 0;
  reserve += Math.max(0, need - delivered);
  return Math.max(0, Math.floor(stock - reserve));
}

const plainRow = (r: { uid?: string; g?: number; dur?: number }) => r.uid === undefined && r.g === undefined && r.dur === undefined;

export function applyTrade(
  v: VillageState,
  playerInv: { id: string; qty: number; uid?: string; g?: number; dur?: number }[],
  offer: { give: Partial<Record<string, number>>; take: Partial<Record<string, number>> },
  relation: number,
): { ok: boolean; reason?: string; valueGive: number; valueTake: number } {
  let valueGive = 0;
  let valueTake = 0;
  for (const [k, qty] of Object.entries(offer.give)) {
    if (!qty) continue;
    // E04: only plain rows can be bartered (unique / graded / worn-down items keep their uid; executeTrade's takeItem
    // removes plain rows only, so counting a uid row here let the player keep the item and still be paid).
    const have = playerInv.reduce((a, x) => a + (x.id === k && plainRow(x) ? x.qty : 0), 0);
    if (!Number.isInteger(qty) || qty < 1 || have < qty) return { ok: false, reason: 'need', valueGive: 0, valueTake: 0 };
    valueGive += offerValue(v, k, qty, relation, 'sell');
  }
  for (const [k, qty] of Object.entries(offer.take)) {
    if (!qty) continue;
    const sk = k as StockKey;
    if (!Number.isInteger(qty) || qty < 1) return { ok: false, reason: 'need', valueGive: 0, valueTake: 0 };
    if (!(sk in v.stock)) return { ok: false, reason: 'stock', valueGive: 0, valueTake: 0 };
    if (sellableAmount(v, sk) < qty) return { ok: false, reason: 'reserve', valueGive: 0, valueTake: 0 };
    valueTake += offerValue(v, k, qty, relation, 'buy');
  }
  // An empty offer is not a trade (it used to raise the relation by +2 per confirm).
  if (valueGive <= 0 && valueTake <= 0) return { ok: false, reason: 'empty', valueGive, valueTake };
  // E04: the village never gives more than it gets (counter prices, relation bonus capped below the spread)
  // (before E04 an empty give side skipped this check: goods for nothing, and +2 relation each time)
  if (valueTake > valueGive * BARTER_FAIR + 1e-9) {
    return { ok: false, reason: 'unfair', valueGive, valueTake };
  }
  return { ok: true, valueGive, valueTake };
}

export function executeTrade(
  v: VillageState,
  takeItem: (id: string, qty: number) => boolean,
  addItem: (id: string, qty: number) => void,
  offer: { give: Partial<Record<string, number>>; take: Partial<Record<string, number>> },
): void {
  for (const [k, qty] of Object.entries(offer.give)) {
    if (!qty) continue;
    takeItem(k, qty);
    if (k in v.stock) (v.stock as VillageStock)[k as StockKey] += qty;
  }
  for (const [k, qty] of Object.entries(offer.take)) {
    if (!qty) continue;
    if (k in v.stock) (v.stock as VillageStock)[k as StockKey] = Math.max(0, v.stock[k as StockKey] - qty);
    addItem(k, qty);
  }
  // Step price pressure: depleting stock already changes unitPrice next call
}

/** Simulate N days of production/consumption for tests. */
export function simulateVillageDays(
  v: VillageState,
  days: number,
  opts: { trade?: boolean; neighborProfile?: StockKey } = {},
): VillageStock {
  const stock = { ...v.stock };
  const spec = specFor(v.id);
  for (let d = 0; d < days; d++) {
    for (const k of Object.keys(stock) as StockKey[]) {
      const mul = productionMul(v.id, k);
      const produced = (k === 'food' ? 2.2 : k === 'wood' ? 1.5 : 0.8) * mul;
      stock[k] += produced;
    }
    // Consumption
    stock.food = Math.max(0, stock.food - v.population.length * economyJson.foodPerCapitaDay);
    stock.tools = Math.max(0, stock.tools - economyJson.toolWearDay);
    if (opts.trade && opts.neighborProfile) {
      const need = opts.neighborProfile;
      if (stock[need] < 10) stock[need] += 3; // caravan top-up
    } else if (spec?.weak[0]) {
      // Without trade, weak goods stagnate / drain
      const w = spec.weak[0]!;
      stock[w] = Math.max(0, stock[w] - 0.6);
    }
  }
  return stock;
}

export function craftLoopProfit(
  buyRawCost: number,
  sellCraftedValue: number,
): number {
  if (buyRawCost <= 0) return 0;
  return (sellCraftedValue - buyRawCost) / buyRawCost;
}

export function emptyOffer(): { give: Partial<Record<string, number>>; take: Partial<Record<string, number>> } {
  return { give: {}, take: {} };
}

/** ITEMS E12: share of the base value a wandering trader pays. */
export const TRADER_RATE = 0.9;

/**
 * ITEMS E12: coins a wandering trader pays for `n` units of `id`, `bonusN` of them at the daily-wish bonus. Rounded DOWN for the
 * whole batch: floor(a) + floor(b) <= floor(a + b), so selling one unit at a time never pays more than selling the batch
 * (the old max(1, round(...)) paid 1 coin per plank sold singly, 2× its value). A sale worth less than 1 coin pays 0: the
 * caller refuses it and keeps the goods.
 */
export function traderPay(id: string, n: number, bonusN = 0): number {
  const k = Math.max(0, Math.floor(n));
  const b = Math.max(0, Math.min(k, Math.floor(bonusN)));
  if (!k) return 0;
  const base = baseValueOf(id) * TRADER_RATE;
  // + 1e-9: 0.9 * 10 must floor to 9, not 8.999…
  return Math.floor(base * (k - b) + base * TRADER_WISH_BONUS * b + 1e-9);
}

export function cloneStock(s: VillageStock): VillageStock {
  return { ...s };
}

export { emptyStock, economyJson };
