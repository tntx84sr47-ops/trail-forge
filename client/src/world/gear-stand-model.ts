/**
 * GFX-38 (ITEMS/GFX): the armour stand at home. Worn gear put away in a crate (hat, vest, coat, trousers, gloves, boots,
 * bag) was invisible: GFX-7 shows goods on the lid and GFX-37 hangs tools on a rack. Now the nearest own crate that holds
 * worn gear gets a wooden dummy beside it, dressed with that gear: the same worn-gear meshes as on the body (gear-meshes.ts)
 * with the GFX-16 wear look. Pure model, without three: which piece goes on which part of the dummy.
 */
import type { Grade } from '@shared/quality.ts';
import { GEAR } from '@shared/data.ts';
import { itemMax } from '@shared/repair.ts';
import { gearKey } from '../actors/gear-wear-model.ts';

type Row = { id?: string; qty?: number; uid?: string; g?: number; dur?: number; sg?: unknown };
export type StandSlot = 'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'bag';
const SLOTS: ReadonlyArray<StandSlot> = ['head', 'chest', 'legs', 'hands', 'feet', 'bag'];

export type StandPiece = { slot: StandSlot; id: string; g: Grade; cond: number; broken: boolean };

/**
 * Dummy sockets in the hero's own body frame (hero-adult.ts: hips 0.92 m, head 1.76 m, hands hanging at the sides, feet
 * at 0.1 m), so each worn-gear mesh sits on the dummy as it sits on the hero.
 */
export const STAND = {
  hat: [0, 1.76, 0],
  vest: [0, 0.92, 0],
  pants: [0, 0.92, 0],
  bag: [0, 0.92, 0],
  gloveL: [-0.3, 0.82, 0],
  gloveR: [0.3, 0.82, 0],
  bootL: [-0.1, 0.1, 0],
  bootR: [0.1, 0.1, 0],
} as const;

/**
 * The gear a crate dresses the dummy in: per slot the best piece (highest grade, then best condition) among the worn-gear
 * ids that have a body mesh. A broken piece is shown too (it is never thrown away), dull and frayed by the wear look.
 */
export function standPieces(rows: ReadonlyArray<Row>, hasMesh: (id: string) => boolean): StandPiece[] {
  const best = new Map<StandSlot, StandPiece>();
  for (const r of rows) {
    const id = r?.id;
    if (typeof id !== 'string' || !hasMesh(id)) continue;
    const slot = (GEAR as Record<string, { slot?: string } | undefined>)[id]?.slot as StandSlot | undefined;
    if (!slot || !SLOTS.includes(slot)) continue;
    const g = Math.max(0, Math.min(4, Math.floor(Number(r.g) || 0))) as Grade;
    const max = itemMax(id as never, g, r.sg as never);
    const dur = Number(r.dur);
    const cond = Number.isFinite(dur) && max > 0 ? Math.max(0, Math.min(1, dur / max)) : 1;
    const p: StandPiece = { slot, id, g, cond, broken: Number.isFinite(dur) && dur <= 0 };
    const o = best.get(slot);
    if (!o || p.g > o.g || (p.g === o.g && (p.cond > o.cond || (p.cond === o.cond && p.id < o.id)))) best.set(slot, p);
  }
  return SLOTS.flatMap((s) => (best.has(s) ? [best.get(s)!] : []));
}

/** Change key: which piece on which slot and its wear band. */
export function standKey(crate: string, pieces: ReadonlyArray<StandPiece>): string {
  return `${crate}:` + pieces.map((p) => `${p.slot}=${gearKey(p.id, p.cond)}/${p.g}`).join(',');
}
