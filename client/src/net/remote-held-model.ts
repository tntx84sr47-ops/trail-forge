/**
 * GFX-17 (ITEMS/GFX): other family members hold their real tool, and their tools and gear show grade and wear.
 * The room already sends every member's hotbar, inventory, toolDurability, equipment and equipQ in state.slices (SLICE_KEYS),
 * but a remote avatar held nothing and its gear never looked worn. Pure model, without three: what a member holds and how
 * worn it is, read from the same fields the local hero uses (GFX-15 heldCondition, GFX-16 gearConditions).
 */
import type { GameState } from '@shared/types.ts';
import type { Grade } from '@shared/quality.ts';
import { heldCondition } from '../actors/held-look-model.ts';
import { gearConditions, type WornSlot } from '../actors/gear-wear-model.ts';

/** The member fields this stage reads (a slice, or the top level for the active member). */
export type MemberView = Pick<GameState, 'inventory' | 'toolDurability' | 'hotbar' | 'hotbarIndex' | 'equipment' | 'equipQ'> & {
  player?: { mounted?: boolean };
};

/** Riding weapons a rider still shows in the hand (the same list as main.ts MOUNTED_TOOLS, LEAD). */
export const RIDER_TOOLS: ReadonlySet<string> = new Set(['dart_rifle', 'net_gun', 'sling', 'lasso', 'bow', 'crossbow']);

/** The member's own fields: state.slices[id], or the top level when `id` is the active member. Null when unknown. */
export function memberView(state: GameState, id: string): MemberView | null {
  if (!id) return null;
  if (id === state.activeId) return state as unknown as MemberView;
  return (state.slices?.[id] as unknown as MemberView | undefined) ?? null;
}

/** What the member shows in the hand: the selected hotbar item; nothing while asleep; a rider only a riding weapon. */
export function memberTool(m: MemberView | null, sleeping = false): string | null {
  if (!m || sleeping || !Array.isArray(m.hotbar)) return null;
  const kind = m.hotbar[m.hotbarIndex ?? 0] as string | null | undefined;
  if (!kind) return null;
  if (m.player?.mounted && !RIDER_TOOLS.has(kind)) return null;
  return kind;
}

/** Grade and condition of the member's held tool (their equipped instance, else their legacy durability). */
export function memberToolCondition(m: MemberView | null, tool: string | null): { grade: Grade; cond: number } | null {
  if (!m || !tool) return null;
  return heldCondition({ inventory: m.inventory ?? [], toolDurability: m.toolDurability ?? {} } as unknown as GameState, tool);
}

/** Worn slots with an instance and their condition, for this member. */
export function memberGear(m: MemberView | null): { slot: WornSlot; id: string; cond: number }[] {
  return m ? gearConditions(m) : [];
}
