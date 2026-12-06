/**
 * ITEMS I-A3 — what a mouse-hover tooltip shows for one bag / crate / gear row: pure data, no DOM, no strings (the client
 * translates). Everything comes from the same tables the game uses (weight, quality / durability, gear, food use),
 * so a tooltip never disagrees with the rules.
 */
import { ITEMS, GEAR } from './data.ts';
import { unitWeight } from './weight.ts';
import { isDurable, itemMax } from './repair.ts';
import { wearState, type Grade, type WearState } from './quality.ts';
import type { InvStack } from './types.ts';

export interface ItemTip {
  id: string;
  qty: number;
  kind: 'gear' | 'tool' | 'food' | 'res';
  unitKg: number;
  totalKg: number;
  grade: Grade | null;
  dur: number | null;
  max: number | null;
  wear: WearState | null;
  gear: { slot: string; armor: number; warmth: number; bagSlots: number; mobility: number } | null;
  use: { hunger: number; thirst: number; hp: number } | null;
  /** What a right click does on PC (the same as the card's main button). */
  quick: 'use' | 'equip' | 'hotbar' | null;
}

type Def = { tool?: boolean; gear?: string; use?: { hunger?: number; thirst?: number; hp?: number } };

export function itemTip(row: Pick<InvStack, 'id' | 'qty'> & { g?: number; dur?: number; sg?: string }): ItemTip {
  const def = (ITEMS as Record<string, Def | undefined>)[row.id] ?? {};
  const g = GEAR[row.id];
  const kind: ItemTip['kind'] = def.gear || g ? 'gear' : def.tool ? 'tool' : def.use ? 'food' : 'res';
  const durable = isDurable(row.id) || row.dur !== undefined;
  const grade = (durable || row.g !== undefined ? (row.g ?? 0) : null) as Grade | null;
  const max = durable ? itemMax(row.id, (row.g ?? 0) as Grade, row.sg) : null;
  const dur = durable ? (row.dur ?? max) : null;
  const unitKg = unitWeight(row.id);
  return {
    id: row.id,
    qty: row.qty,
    kind,
    unitKg,
    totalKg: Math.round(unitKg * row.qty * 10) / 10,
    grade,
    dur,
    max,
    wear: dur !== null && max ? wearState(dur, max) : null,
    gear: g ? { slot: g.slot, armor: g.armor ?? 0, warmth: g.warmth ?? 0, bagSlots: g.bagSlots ?? 0, mobility: g.mobility ?? 0 } : null,
    use: def.use ? { hunger: def.use.hunger ?? 0, thirst: def.use.thirst ?? 0, hp: def.use.hp ?? 0 } : null,
    quick: def.use ? 'use' : kind === 'gear' ? 'equip' : def.tool ? 'hotbar' : null,
  };
}
