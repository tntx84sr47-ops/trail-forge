/**
 * GFX-16 (ITEMS/GFX): worn gear shows its wear. Each worn slot keeps an instance {g, dur, sg} in `state.equipQ` (ITEMS
 * I2/I5b); its grade is already drawn by the gear art (gear-meshes.ts trim), its condition was not. Pure model, without
 * three: each slot's condition and the look it means — the GFX-15 rule (wear shows from half condition down, broken =
 * full rust) plus cloth and leather fading toward dust. The grade steel tint is NOT applied here (the art shows grade).
 */
import type { GameState } from '@shared/types.ts';
import type { Grade } from '@shared/quality.ts';
import { itemMax } from '@shared/repair.ts';
import { toolLook, type ToolLook } from './held-look-model.ts';

export const GEAR_SLOTS = ['head', 'chest', 'legs', 'hands', 'feet', 'bag'] as const;
export type WornSlot = (typeof GEAR_SLOTS)[number];

/** Worn slots with an instance: item id and condition 0..1 (the same itemMax the game wears against). */
export function gearConditions(state: Pick<GameState, 'equipment' | 'equipQ'>): { slot: WornSlot; id: string; cond: number }[] {
  const out: { slot: WornSlot; id: string; cond: number }[] = [];
  const eq = (state.equipment ?? {}) as Partial<Record<WornSlot, string>>;
  for (const slot of GEAR_SLOTS) {
    const id = eq[slot];
    const q = state.equipQ?.[slot as keyof NonNullable<GameState['equipQ']>];
    if (!id || !q) continue;
    const max = itemMax(id, (q.g ?? 0) as Grade, q.sg);
    out.push({ slot, id, cond: Math.max(0, Math.min(1, (q.dur ?? max) / max)) });
  }
  return out;
}

/** The look of worn gear at `cond`: the GFX-15 wear (no grade steel, no glint) and cloth fading from half wear down. */
export function gearLook(cond: number): ToolLook {
  const t = toolLook(0, cond);
  const c = Math.max(0, Math.min(1, cond));
  const wear = Math.max(0, Math.min(1, (0.5 - c) / 0.5));
  return { ...t, fade: c <= 0 ? 0.5 : wear * 0.35, grime: c <= 0 ? 0.4 : t.grime };
}

/** 6 bands per slot (re-tint only when the look really changes). */
export function gearKey(id: string, cond: number): string {
  return `${id}|${Math.round(Math.max(0, Math.min(1, cond)) * 5)}`;
}
