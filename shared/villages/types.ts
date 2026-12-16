/** Living village economy — pure data, no DOM. */

export type VillageTier = 'camp' | 'hamlet' | 'village' | 'town';

export type StockKey = 'wood' | 'stone' | 'fiber' | 'food' | 'hide' | 'tools' | 'goods' | 'coins';

export type VillageBuildingType =
  | 'house'
  | 'warehouse'
  | 'field'
  | 'well'
  | 'workshop'
  | 'forge'
  | 'palisade'
  | 'gate'
  | 'tower'
  | 'market'
  | 'hall'
  | 'hearth'
  | 'shrine'
  | 'pier';

export type BuildStage = 'plan' | 'foundation' | 'frame' | 'walls' | 'roof' | 'done';

export type VillageProfession =
  | 'lumberjack'
  | 'mason'
  | 'forager'
  | 'hunter'
  | 'fisher'
  | 'farmer'
  | 'porter'
  | 'builder'
  | 'trader'
  | 'guard'
  | 'child'
  | 'elder';

export interface VillageStock {
  wood: number;
  stone: number;
  fiber: number;
  food: number;
  hide: number;
  tools: number;
  goods: number;
  coins: number;
}

export interface VillageBuilding {
  id: string;
  type: VillageBuildingType;
  level: number;
  x: number;
  z: number;
  rot: number;
  hp: number;
  maxHp: number;
  stage: BuildStage;
  progress: number;
  /** W1: kept by the world — ×100 HP, heals, never damaged in Family, nobody builds within 15 m. */
  landmark?: boolean;
}

export interface VillageProject {
  type: VillageBuildingType;
  buildingId: string;
  need: Partial<VillageStock>;
  delivered: Partial<VillageStock>;
}

export interface VillageEvent {
  t: number;
  kind: string;
  textRu: string;
  textEn: string;
}

export interface VillageName {
  ru: string;
  en: string;
}

export interface VillageState {
  id: string;
  name: VillageName;
  center: { x: number; z: number };
  radius: number;
  tier: VillageTier;
  stock: VillageStock;
  stockCap: number;
  population: string[];
  housingCap: number;
  morale: number;
  foodDays: number;
  threat: number;
  buildings: VillageBuilding[];
  project: VillageProject | null;
  relations: Record<string, number>;
  guards: number;
  events: VillageEvent[];
  councilT: number;
  aggregateT: number;
  /** Seconds the council waits before planning the next building. */
  buildRestT?: number;
  /** Player diplomacy flags (E4). */
  atWar?: boolean;
  allied?: boolean;
}

export interface CaravanState {
  id: string;
  fromId: string;
  toId: string;
  x: number;
  z: number;
  yaw: number;
  cargo: Partial<VillageStock>;
  progress: number;
  members: string[];
  horse: boolean;
  /** WORLD MAP-REAL-26: index of the trail waypoint the cart drives to (v2; the road itself is derived from the ids). */
  leg?: number;
}

export interface RaidState {
  id: string;
  fromId: string;
  toId: string;
  x: number;
  z: number;
  yaw: number;
  strength: number;
  maxStrength: number;
  phase: 'march' | 'fight' | 'loot' | 'retreat' | 'done';
  members: string[];
  truceUntil: number;
}

export interface MarketPrices {
  wood: number;
  stone: number;
  fiber: number;
  food: number;
  hide: number;
  tools: number;
  goods: number;
}

export const STOCK_KEYS: StockKey[] = [
  'wood',
  'stone',
  'fiber',
  'food',
  'hide',
  'tools',
  'goods',
  'coins',
];

export function emptyStock(n = 0): VillageStock {
  return {
    wood: n,
    stone: n,
    fiber: n,
    food: n,
    hide: n,
    tools: n,
    goods: n,
    coins: n,
  };
}

export function cloneStock(s: VillageStock): VillageStock {
  return { ...s };
}

export function stockSum(s: Partial<VillageStock>): number {
  let n = 0;
  for (const k of STOCK_KEYS) n += s[k] ?? 0;
  return n;
}
