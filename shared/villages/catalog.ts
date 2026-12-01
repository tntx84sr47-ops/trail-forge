import type {
  BuildStage,
  MarketPrices,
  StockKey,
  VillageBuildingType,
  VillageStock,
  VillageTier,
} from './types.ts';
import { emptyStock } from './types.ts';

export const BUILD_STAGES: BuildStage[] = ['plan', 'foundation', 'frame', 'walls', 'roof', 'done'];

/** Per-stage resource costs (cumulative delivery tracked on project). */
export const STAGE_COST: Record<Exclude<BuildStage, 'done'>, Partial<VillageStock>> = {
  plan: { wood: 2 },
  foundation: { wood: 6, stone: 8 },
  frame: { wood: 14 },
  walls: { wood: 10, stone: 4, fiber: 4 },
  roof: { wood: 8, fiber: 6 },
};

export const BUILDING_META: Record<
  VillageBuildingType,
  {
    housing: number;
    stockCap: number;
    foodPerDay: number;
    morale: number;
    guards: number;
    trade: number;
    threatReduce: number;
  }
> = {
  house: { housing: 4, stockCap: 0, foodPerDay: 0, morale: 2, guards: 0, trade: 0, threatReduce: 0 },
  warehouse: { housing: 0, stockCap: 80, foodPerDay: 0, morale: 0, guards: 0, trade: 0, threatReduce: 0 },
  field: { housing: 0, stockCap: 0, foodPerDay: 2.2, morale: 0, guards: 0, trade: 0, threatReduce: 0 },
  well: { housing: 0, stockCap: 0, foodPerDay: 0.4, morale: 3, guards: 0, trade: 0, threatReduce: 0 },
  workshop: { housing: 0, stockCap: 10, foodPerDay: 0, morale: 1, guards: 0, trade: 0, threatReduce: 0 },
  forge: { housing: 0, stockCap: 10, foodPerDay: 0, morale: 1, guards: 0, trade: 1, threatReduce: 0 },
  palisade: { housing: 0, stockCap: 0, foodPerDay: 0, morale: 2, guards: 1, trade: 0, threatReduce: 12 },
  gate: { housing: 0, stockCap: 0, foodPerDay: 0, morale: 1, guards: 1, trade: 0, threatReduce: 6 },
  tower: { housing: 0, stockCap: 0, foodPerDay: 0, morale: 2, guards: 2, trade: 0, threatReduce: 18 },
  market: { housing: 0, stockCap: 20, foodPerDay: 0, morale: 4, guards: 0, trade: 3, threatReduce: 0 },
  hall: { housing: 2, stockCap: 30, foodPerDay: 0, morale: 8, guards: 1, trade: 1, threatReduce: 4 },
  hearth: { housing: 0, stockCap: 0, foodPerDay: 0, morale: 6, guards: 0, trade: 0, threatReduce: 0 },
  shrine: { housing: 0, stockCap: 0, foodPerDay: 0, morale: 10, guards: 0, trade: 0, threatReduce: 0 },
  pier: { housing: 0, stockCap: 15, foodPerDay: 0.8, morale: 2, guards: 0, trade: 2, threatReduce: 0 },
};

export const TIER_ORDER: VillageTier[] = ['camp', 'hamlet', 'village', 'town'];

export const TIER_REQ: Record<
  VillageTier,
  { pop: number; houses: number; stockCap: number; need?: VillageBuildingType[] }
> = {
  camp: { pop: 0, houses: 0, stockCap: 0 },
  hamlet: { pop: 6, houses: 1, stockCap: 40, need: ['warehouse'] },
  village: { pop: 12, houses: 3, stockCap: 100, need: ['hall', 'market'] },
  town: { pop: 22, houses: 6, stockCap: 200, need: ['forge', 'tower'] },
};

export function nextStage(stage: BuildStage): BuildStage | null {
  const i = BUILD_STAGES.indexOf(stage);
  if (i < 0 || i >= BUILD_STAGES.length - 1) return null;
  return BUILD_STAGES[i + 1]!;
}

export function costForStage(stage: BuildStage): Partial<VillageStock> {
  if (stage === 'done') return {};
  return { ...STAGE_COST[stage] };
}

export function totalCostToDone(from: BuildStage = 'plan'): VillageStock {
  const out = emptyStock();
  for (const s of BUILD_STAGES) {
    if (s === 'done') break;
    if (BUILD_STAGES.indexOf(s) < BUILD_STAGES.indexOf(from)) continue;
    const c = STAGE_COST[s as Exclude<BuildStage, 'done'>];
    for (const k of Object.keys(c) as StockKey[]) out[k] += c[k] ?? 0;
  }
  return out;
}

export function basePrices(): MarketPrices {
  return { wood: 4, stone: 5, fiber: 3, food: 6, hide: 7, tools: 14, goods: 10 };
}

/** Demand/supply price from village stock vs soft targets. */
export function priceFor(stock: VillageStock, key: keyof MarketPrices): number {
  const base = basePrices()[key];
  const soft: Record<keyof MarketPrices, number> = {
    wood: 40,
    stone: 30,
    fiber: 25,
    food: 50,
    hide: 18,
    tools: 8,
    goods: 12,
  };
  const have = stock[key];
  const want = soft[key];
  const ratio = want / Math.max(1, have);
  return Math.max(1, Math.round(base * Math.min(3, Math.max(0.35, ratio))));
}

export function gatherYield(
  kind: 'tree' | 'stone' | 'fiber' | 'hunt' | 'fish' | 'farm',
  villageId?: string,
): {
  key: StockKey;
  amount: number;
} {
  let key: StockKey = 'wood';
  let amount = 2;
  switch (kind) {
    case 'tree':
      key = 'wood';
      amount = 3;
      break;
    case 'stone':
      key = 'stone';
      amount = 2;
      break;
    case 'fiber':
      key = 'fiber';
      amount = 2;
      break;
    case 'hunt':
      key = 'food';
      amount = 4;
      break;
    case 'fish':
      key = 'food';
      amount = 3;
      break;
    case 'farm':
      key = 'food';
      amount = 2;
      break;
  }
  if (villageId) {
    // Lazy import avoided — mul applied in sim via productionMul
    void villageId;
  }
  return { key, amount };
}
