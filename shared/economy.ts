/** Village market pricing + 30-day economy helpers. */
import economyJson from '../data/economy.json';
import villagesJson from '../data/villages.json';
import type { VillageState, VillageStock, StockKey } from './villages/types.ts';
import { emptyStock } from './villages/types.ts';

export type EconKey = keyof typeof economyJson.baseValue;

const BASE = economyJson.baseValue as Record<string, number>;
const CLAMP = economyJson.priceClamp;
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

export function unitPrice(
  v: VillageState,
  key: string,
  relation = 0,
  side: 'buy' | 'sell' = 'buy',
): number {
  const base = BASE[key] ?? 1;
  const rawStock = (v.stock as unknown as Record<string, number | undefined>)[key];
  const inStock = typeof rawStock === 'number';
  const stockKey = (inStock ? key : 'goods') as StockKey;
  // Non-stock catalog items (plank, rope, …) price near base — avoids goods-scarcity hyperinflation
  const stock = inStock ? Math.max(0.5, v.stock[stockKey] ?? 1) : 12;
  const demand = inStock ? demandFor(v, stockKey) : 1;
  let mul = demand / stock;
  mul = Math.max(CLAMP.min, Math.min(CLAMP.max, mul));
  const relAdj = 1 - Math.max(-1, Math.min(1, relation / 100)) * REL * (side === 'buy' ? 1 : -1);
  // Selling crafted mid-tier back to villages fences at 85% (anti buy→craft→sell loop)
  const fence = !inStock && side === 'sell' ? 0.85 : 1;
  return Math.max(0.1, base * mul * relAdj * fence);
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

export function applyTrade(
  v: VillageState,
  playerInv: { id: string; qty: number }[],
  offer: { give: Partial<Record<string, number>>; take: Partial<Record<string, number>> },
  relation: number,
): { ok: boolean; reason?: string; valueGive: number; valueTake: number } {
  let valueGive = 0;
  let valueTake = 0;
  for (const [k, qty] of Object.entries(offer.give)) {
    if (!qty) continue;
    const have = playerInv.find((x) => x.id === k)?.qty ?? 0;
    if (have < qty) return { ok: false, reason: 'need', valueGive: 0, valueTake: 0 };
    valueGive += unitPrice(v, k, relation, 'sell') * qty;
  }
  for (const [k, qty] of Object.entries(offer.take)) {
    if (!qty) continue;
    const sk = k as StockKey;
    if (!(sk in v.stock)) return { ok: false, reason: 'stock', valueGive: 0, valueTake: 0 };
    if (sellableAmount(v, sk) < qty) return { ok: false, reason: 'reserve', valueGive: 0, valueTake: 0 };
    valueTake += unitPrice(v, k, relation, 'buy') * qty;
  }
  // Fair within 25% after relation
  if (valueTake > valueGive * 1.25 && valueGive > 0) {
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

export function cloneStock(s: VillageStock): VillageStock {
  return { ...s };
}

export { emptyStock, economyJson };
