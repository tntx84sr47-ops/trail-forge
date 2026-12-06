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
import { gearSheet, type GearKey } from './tool-sheet.ts';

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
    gear: g ? gearNow(row, g) : null,
    use: def.use ? { hunger: def.use.hunger ?? 0, thirst: def.use.thirst ?? 0, hp: def.use.hp ?? 0 } : null,
    quick: def.use ? 'use' : kind === 'gear' ? 'equip' : def.tool ? 'hotbar' : null,
  };
}

/** I-C5: what this piece gives now (grade × variant × condition, broken = nothing; bag slots floored), as gearSheet shows it. */
function gearNow(row: { id: string; g?: number; dur?: number; sg?: string }, g: { slot: string; armor?: number; warmth?: number; bagSlots?: number; mobility?: number }) {
  const sh = gearSheet(row.id, { g: row.g, dur: row.dur, sg: row.sg });
  const v = (k: GearKey, base = 0) => sh?.stats.find((x) => x.key === k)?.now ?? base;
  return { slot: g.slot, armor: v('armor'), warmth: v('warmth'), bagSlots: v('bagSlots'), mobility: v('mobility') };
}
