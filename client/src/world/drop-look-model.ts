/**
 * GFX-19 (ITEMS/GFX): things on the ground look like what they are. Until now a pile (state.drops: gather tosses, a dropped
 * unique item, boss rewards, a collapsed crate's contents) was a log / rock / tuft pile for wood, stone and fiber and the
 * same golden 0.3 m cube for everything else. Pure model, without three: which art a dropped item lies as, how many
 * pieces, how it lies, and the condition of a unique item (the GFX-15 / GFX-16 look). Built by drop-look.ts.
 */
import { GEAR } from '@shared/data.ts';
import type { GroundDrop } from '@shared/types.ts';
import type { Grade } from '@shared/quality.ts';
import { itemMax } from '@shared/repair.ts';
import { SHAPED_TOOLS } from '../actors/tool-shaped-ids.ts';
import { WORN_GEAR_IDS } from '../actors/gear-worn-ids.ts';
import { lookOf, type GoodsShape } from './store-goods-model.ts';

/**
 * - `pile`: today's wood / stone / fiber piles (kept: they already read);
 * - `tool`: the held-tool mesh (tool-meshes.ts) lying on its side — tools, weapons and the item art for meat, hide, rope …;
 * - `gear`: the worn-gear mesh (gear-meshes.ts) laid down;
 * - `goods`: the GFX-7 goods shape and colour, 1–3 pieces;
 * - `bundle`: arrows / bolts, a small tied bundle;
 * - `tack`: horse tack and kits, a folded block in the material's colour;
 * - `box`: anything else (the old cube).
 */
export type DropArt = 'pile' | 'tool' | 'gear' | 'goods' | 'bundle' | 'tack' | 'box';

const PILES: ReadonlySet<string> = new Set(['wood', 'planks', 'log', 'stone', 'flint', 'ore', 'iron_ore', 'fiber', 'reed', 'herb']);
const BUNDLES: ReadonlySet<string> = new Set(['arrow', 'blunt_arrow', 'crossbow_bolt']);

/** Folded-block colours for horse tack and kits (leather, cloth, iron, wood). */
export const TACK_LOOK: Readonly<Record<string, [number, [number, number, number]]>> = {
  saddle: [0x6a3f22, [0.5, 0.2, 0.38]],
  pack_saddle: [0x7a5532, [0.55, 0.22, 0.45]],
  horse_blanket: [0x8c3b2e, [0.55, 0.08, 0.42]],
  quilted_barding: [0x6d6a8a, [0.6, 0.12, 0.45]],
  rope_halter: [0xb89a62, [0.28, 0.06, 0.24]],
  leather_bridle: [0x5e3a22, [0.3, 0.06, 0.24]],
  wood_stirrups: [0x8a6038, [0.26, 0.1, 0.14]],
  iron_stirrups: [0x7b8288, [0.26, 0.1, 0.14]],
  iron_shoes: [0x6f767b, [0.24, 0.06, 0.2]],
  studded_shoes: [0x5f666b, [0.24, 0.07, 0.2]],
  plume: [0xd9c27a, [0.3, 0.05, 0.08]],
  repair_kit: [0x8a5a34, [0.3, 0.14, 0.2]],
  trade_pack: [0x9a7a4c, [0.5, 0.36, 0.4]],
};

const has = (list: ReadonlyArray<string> | ReadonlySet<string>, id: string) => (list as ReadonlySet<string>).has?.(id) ?? (list as ReadonlyArray<string>).includes(id);

export function dropArt(item: string): DropArt {
  if (PILES.has(item)) return 'pile';
  if (BUNDLES.has(item)) return 'bundle';
  if (has(WORN_GEAR_IDS, item)) return 'gear';
  if (has(SHAPED_TOOLS, item)) return 'tool';
  if (lookOf(item)) return 'goods';
  if (TACK_LOOK[item]) return 'tack';
  return 'box';
}

/** Gear slot of a worn-gear item (for the socket that builds its mesh), or null. */
export function gearSlot(item: string): 'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'bag' | null {
  return ((GEAR as Record<string, { slot?: string } | undefined>)[item]?.slot as never) ?? null;
}

/** Goods pieces on the ground: 1 for a single, 2 from 3, 3 from 8. */
export function goodsPieces(qty: number): number {
  return qty >= 8 ? 3 : qty >= 3 ? 2 : 1;
}

/** Goods shape and colour (GFX-7 table). */
export function goodsLook(item: string): [GoodsShape, number] | null {
  return lookOf(item);
}

/** Stable 0..1 hash of a drop id: the yaw a piece lies at (no spinning on the ground). */
export function restYaw(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

/** Grade and condition 0..1 of a dropped unique item (null for a plain pile). */
export function dropCondition(d: Pick<GroundDrop, 'item' | 'row'>): { grade: Grade; cond: number } | null {
  const r = d.row as { g?: number; dur?: number; sg?: unknown } | undefined;
  if (!r) return null;
  const g = Math.max(0, Math.min(4, Math.round(r.g ?? 0))) as Grade;
  const max = itemMax(d.item, g, r.sg as never);
  if (!(max > 0)) return { grade: g, cond: 1 };
  return { grade: g, cond: Math.max(0, Math.min(1, (r.dur ?? max) / max)) };
}

/** Lying pose of a mesh kind: tools on their side; flat clothes laid down; hats, boots, gloves and bags stand. */
export function lieFlat(art: DropArt, slot: ReturnType<typeof gearSlot>): boolean {
  if (art === 'tool') return true;
  if (art === 'gear') return slot === 'chest' || slot === 'legs';
  return false;
}

/** Longest side a dropped mesh is scaled down to (so a coat does not lie as big as a person). */
export const DROP_MAX = { tool: 0.8, gear: 0.55 } as const;
