/** Client-side item catalog (mirrors future data/ until Claude lands shared). */
export type ItemId =
  | 'axe'
  | 'pick'
  | 'sickle'
  | 'dart_rifle'
  | 'net_gun'
  | 'lasso'
  | 'sling'
  | 'hammer'
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'meat'
  | 'hide'
  | 'scrap'
  | 'seed_fiber'
  | 'bandage';

export interface ItemDef {
  id: ItemId;
  icon: string;
  stack: number;
  tool?: boolean;
  anim?: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  axe: { id: 'axe', icon: '🪓', stack: 1, tool: true, anim: 'swing_axe' },
  pick: { id: 'pick', icon: '⛏️', stack: 1, tool: true, anim: 'swing_pick' },
  sickle: { id: 'sickle', icon: '🌾', stack: 1, tool: true, anim: 'use_tool' },
  dart_rifle: { id: 'dart_rifle', icon: '🎯', stack: 1, tool: true, anim: 'aim_dart' },
  net_gun: { id: 'net_gun', icon: '🕸️', stack: 1, tool: true, anim: 'throw_net' },
  lasso: { id: 'lasso', icon: '🪢', stack: 1, tool: true, anim: 'throw_lasso' },
  sling: { id: 'sling', icon: '🪨', stack: 1, tool: true, anim: 'use_tool' },
  hammer: { id: 'hammer', icon: '🔨', stack: 1, tool: true, anim: 'use_tool' },
  wood: { id: 'wood', icon: '🪵', stack: 50 },
  stone: { id: 'stone', icon: '🪨', stack: 50 },
  fiber: { id: 'fiber', icon: '🌿', stack: 50 },
  meat: { id: 'meat', icon: '🥩', stack: 20 },
  hide: { id: 'hide', icon: '🦌', stack: 20 },
  scrap: { id: 'scrap', icon: '⚙️', stack: 50 },
  seed_fiber: { id: 'seed_fiber', icon: '🌱', stack: 20 },
  bandage: { id: 'bandage', icon: '🩹', stack: 10 },
};

export const HOTBAR_TOOLS: ItemId[] = [
  'axe',
  'pick',
  'sickle',
  'dart_rifle',
  'net_gun',
  'lasso',
];
