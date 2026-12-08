/**
 * LEAD S-98c591f — is the tool in hand broken? Same rule as repair.ts toolCycle (crafted instance in hand, else the starting
 * tool's toolDurability), read-only, so the gather card can say «Топор сломан — почини» instead of «Дерево · топор · Действие».
 */
import type { GameState } from './types.ts';
import { DURABLE_TOOLS, toolInstance } from './repair.ts';

export function toolBroken(state: GameState, tool: string | null | undefined): boolean {
  if (!tool) return false;
  const inst = toolInstance(state, tool);
  if (inst) return (inst.dur ?? 1) <= 0;
  if (!DURABLE_TOOLS.has(tool) || !(tool in (state.toolDurability ?? {}))) return false;
  return ((state.toolDurability as Record<string, number>)[tool] ?? 100) <= 0;
}

/** The repair window's target key for the tool in hand (repair-panel.ts keys): the crafted instance, else the starting tool. */
export function repairKeyFor(state: GameState, tool: string): string {
  const inst = toolInstance(state, tool);
  return inst?.uid ? `u:${inst.uid}` : `t:${tool}`;
}
