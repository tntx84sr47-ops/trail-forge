import itemsJson from '../data/items.json';
import recipesJson from '../data/recipes.json';
import buildablesJson from '../data/buildables.json';
import animalsJson from '../data/animals.json';
import plantsJson from '../data/plants.json';
import gearJson from '../data/gear.json';
import albumJson from '../data/album.json';

export type ItemId = keyof typeof itemsJson.items & string;

export interface ItemDef {
  id: ItemId;
  icon: string;
  stack: number;
  tool?: boolean;
  anim?: string;
}

export const ITEMS = itemsJson.items as Record<ItemId, ItemDef>;
export const HOTBAR_TOOLS = itemsJson.hotbarTools as ItemId[];

export type CraftStation = 'none' | 'campfire' | 'workbench' | 'workbench_2' | 'furnace';

export interface Recipe {
  id: string;
  output: ItemId;
  qty: number;
  cost: Partial<Record<ItemId, number>>;
  meta?: {
    farm?: boolean;
    labor?: number;
    place?: BuildId;
    station?: CraftStation;
    /** Progression goal key for craft-hint clouds (A1). */
    goalId?: string;
    time?: number;
    tier?: 'raw' | 'mid' | 'goods' | 'build';
    unlock?: string;
    /** Craft menu tab. */
    cat?: 'tools' | 'weapons' | 'clothes' | 'horse' | 'food' | 'build' | 'trade' | 'materials'; // LEAD: weapons tab (owner 2026-12-07)
    /** Icon for recipes whose output is a placed object (campfire, tent…), not an item. */
    icon?: string;
    /** ITEMS RANGED-1: 'hardcore' = shown and craftable only in Hardcore worlds (broadhead arrows). */
    mode?: 'hardcore';
  };
}

export const RECIPES = recipesJson as Recipe[];

export type BuildId =
  | 'foundation'
  | 'wall'
  | 'door'
  | 'window'
  | 'roof'
  | 'gate'
  | 'stairs'
  | 'crate'
  | 'workbench'
  | 'workbench_2'
  | 'workbench_3'
  | 'furnace'
  | 'bed'
  | 'pen'
  | 'farm_plot'
  | 'campfire'
  | 'tent'
  | 'cabin'
  | 'cart'
  | 'ward_cabinet'
  | 'vice' // ==== ITEMS ==== C2-4 bench attachments
  | 'grindstone'
  | 'tanning_rack';

export type BuildMat = 'wood' | 'stone' | 'metal';

export interface Buildable {
  id: BuildId;
  size: [number, number, number];
  snap: number;
  cost: Partial<Record<ItemId, number>>;
}

export const BUILDABLES = buildablesJson as Buildable[];

export const ANIMALS = animalsJson;
export const PLANTS = plantsJson;

export type ResourceKind = keyof typeof plantsJson.resources;

export const TOOL_FOR = Object.fromEntries(
  Object.entries(plantsJson.resources).map(([k, v]) => [k, v.tool]),
) as Record<ResourceKind, ItemId>;

export const DROP_FOR = Object.fromEntries(
  Object.entries(plantsJson.resources).map(([k, v]) => [k, v.drop]),
) as Record<ResourceKind, { id: ItemId; base: number }>;

export const TOAST_FOR = Object.fromEntries(
  Object.entries(plantsJson.resources).map(([k, v]) => [k, v.toast]),
) as Record<ResourceKind, string>;

export const ANIM_FOR = Object.fromEntries(
  Object.entries(plantsJson.resources).map(([k, v]) => [k, v.anim]),
) as Record<ResourceKind, string>;

export const FARM_CFG = plantsJson.farm;

export const ALBUM_CARDS = albumJson.cards;

/** Wearable equipment stats (armor %, warmth, mobility, bag slots). */
export const GEAR = Object.fromEntries(gearJson.items.map((g) => [g.id, g])) as Record<
  string,
  { id: string; slot: string; armor?: number; warmth?: number; mobility?: number; bagSlots?: number; ru: string; en: string }
>;
