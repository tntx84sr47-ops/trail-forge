/**
 * LEAD GEAR-UX-1 — "is this better than what I have on?" for every bag row. Pure; never changes state.
 *
 * Clothes (`gear` items): compare what each piece gives NOW (grade × variant × condition, via itemTip) with the piece worn in
 * that slot, stat by stat (armour, warmth, bag slots, mobility). Rule = dominance: better only if no stat is lower and at least one
 * is higher; a trade-off (one up, one down) is "different" and is never highlighted as better. An empty slot is filled by any piece
 * that gives something. A broken piece is never better.
 * Hand items (tools / weapons): the loadout score (grade × sidegrade × condition) against what is in that typed slot; ≥ 3 % is
 * better, ≤ −3 % is worse. A locked slot never shows upgrades.
 */
import { GEAR, ITEMS } from './data.ts';
import { itemTip } from './item-tip.ts';
import { candidates, current, prefsOf, slotOf, type LoadoutSlot } from './loadout.ts';
import type { GameState, GearSlot, InvStack } from './types.ts';

export type Verdict = 'better' | 'worse' | 'different' | 'same';
export type StatKey = 'armor' | 'warmth' | 'bagSlots' | 'mobility';
export const STAT_KEYS: readonly StatKey[] = ['armor', 'warmth', 'bagSlots', 'mobility'];

export interface Compare {
  kind: 'wear' | 'hand';
  /** Clothing slot or typed hand slot this row competes for. */
  slot: GearSlot | LoadoutSlot;
  verdict: Verdict;
  /** Stat deltas for clothes (row − worn), only the non-zero ones. */
  stats: Partial<Record<StatKey, number>>;
  /** Hand items: percent and grade difference against what is held. */
  pct?: number;
  grade?: number;
  /** True when the slot is empty (the piece would fill it). */
  fills: boolean;
  broken: boolean;
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

function wornRow(state: GameState, slot: GearSlot): InvStack | null {
  const id = state.equipment?.[slot];
  if (!id) return null;
  const q = state.equipQ?.[slot];
  return { id, qty: 1, ...(q ? { g: q.g, dur: q.dur, ...(q.sg ? { sg: q.sg } : {}) } : {}) } as InvStack;
}

export function compareWear(state: GameState, row: InvStack): Compare | null {
  const def = GEAR[row.id] as { slot?: GearSlot } | undefined;
  const slot = def?.slot ?? ((ITEMS[row.id] as { gear?: GearSlot } | undefined)?.gear);
  if (!slot) return null;
  const mine = itemTip(row).gear;
  const broken = row.dur !== undefined && row.dur <= 0;
  const w = wornRow(state, slot);
  const worn = w ? itemTip(w).gear : null;
  const stats: Compare['stats'] = {};
  let up = 0;
  let down = 0;
  for (const k of STAT_KEYS) {
    const d = r1((mine?.[k] ?? 0) - (worn?.[k] ?? 0));
    if (d !== 0) stats[k] = d;
    if (d > 0) up++;
    if (d < 0) down++;
  }
  let verdict: Verdict = up && !down ? 'better' : down && !up ? 'worse' : up && down ? 'different' : 'same';
  if (broken && verdict === 'better') verdict = 'worse'; // a broken piece gives nothing, so "better" would be a lie
  if (w && w.uid !== undefined && row.uid !== undefined && w.uid === row.uid) verdict = 'same';
  return { kind: 'wear', slot, verdict, stats, fills: !w, broken };
}

export function compareHand(state: GameState, row: InvStack): Compare | null {
  const slot = slotOf(row.id);
  if (!slot || slot === 'ammo') return null;
  const key = row.uid ?? `bag:${row.id}`;
  const cand = candidates(state, slot).find((c) => c.key === key);
  if (!cand) return null;
  const now = current(state, slot);
  if (now && now.key === cand.key) return { kind: 'hand', slot, verdict: 'same', stats: {}, fills: false, broken: cand.broken };
  const pct = now && now.score > 0 ? Math.round((cand.score / now.score - 1) * 100) : cand.score > 0 ? 100 : 0;
  const grade = cand.g - (now?.g ?? 0);
  let verdict: Verdict = cand.broken ? 'worse' : !now ? 'better' : pct >= 3 ? 'better' : pct <= -3 ? 'worse' : 'same';
  if ((prefsOf(state).lock ?? []).includes(slot) && verdict === 'better') verdict = 'different'; // locked: never pushed
  return { kind: 'hand', slot, verdict, stats: {}, pct, grade, fills: !now, broken: cand.broken };
}

/** Comparison for any bag row, or null when it is not wearable / holdable. */
export function compareRow(state: GameState, row: InvStack): Compare | null {
  if ((GEAR[row.id] as unknown) || (ITEMS[row.id] as { gear?: string } | undefined)?.gear) return compareWear(state, row);
  if ((ITEMS[row.id] as { tool?: boolean } | undefined)?.tool) return compareHand(state, row);
  return null;
}

/** Indexes of bag rows that beat what is worn / held, with their comparison. */
export function upgrades(state: GameState): Array<{ idx: number; cmp: Compare }> {
  const out: Array<{ idx: number; cmp: Compare }> = [];
  state.inventory.forEach((row, idx) => {
    if (row.qty <= 0) return;
    const cmp = compareRow(state, row);
    if (cmp && cmp.verdict === 'better') out.push({ idx, cmp });
  });
  return out;
}

/** Number of upgrades per slot (clothing or hand), for the badges on the equipment screen. */
export function upgradesBySlot(state: GameState): Partial<Record<GearSlot | LoadoutSlot, number>> {
  const n: Partial<Record<GearSlot | LoadoutSlot, number>> = {};
  for (const u of upgrades(state)) n[u.cmp.slot] = (n[u.cmp.slot] ?? 0) + 1;
  return n;
}
