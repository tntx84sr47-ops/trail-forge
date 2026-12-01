import type { ItemId } from './items';

export interface Recipe {
  id: string;
  output: ItemId;
  qty: number;
  cost: Partial<Record<ItemId, number>>;
}

export const RECIPES: Recipe[] = [
  { id: 'craft_bandage', output: 'bandage', qty: 2, cost: { fiber: 3 } },
  { id: 'craft_sling', output: 'sling', qty: 1, cost: { fiber: 4, hide: 1 } },
  { id: 'craft_hammer', output: 'hammer', qty: 1, cost: { wood: 4, stone: 2 } },
  { id: 'craft_seed', output: 'seed_fiber', qty: 3, cost: { fiber: 2 } },
];
