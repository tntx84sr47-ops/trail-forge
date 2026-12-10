/* COMBAT — use-wear for throwing tools (ITEMS T-18 / I5 ask: "a weaponHit-style wear hook for sling/lasso").
 * One throw (fire) with a crafted sling or lasso costs 1 durability through ITEMS' weaponHit (25 % / 10 % / broke toasts
 * come from there). Starting / plain tools carry no instance and never wear. A broken throwing tool:
 *  - Classic and Hardcore: the throw does not happen ("Tool is broken — repair it" toast); the item is kept, repairable.
 *  - Family: it still works as a basic tool and stops wearing (same rule as ITEMS toolCycle) — a child is never stuck.
 * Deterministic: no clock, no randomness (audit A). */
import { toolInstance, weaponHit } from '../repair.ts';
import type { GameEvent, GameState } from '../types.ts';

/** Tools that wear per throw. Melee hits with them already wear through playerMeleeDamage → weaponHit. */
export const THROW_WEAR_TOOLS: ReadonlySet<string> = new Set(['sling', 'lasso']);

/** One throw with `tool`. Returns false when the throw must not happen (broken, not Family). */
export function throwUse(state: GameState, tool: string | null | undefined, events: GameEvent[]): boolean {
  if (!tool || !THROW_WEAR_TOOLS.has(tool)) return true;
  const inst = toolInstance(state, tool);
  if (!inst || typeof inst.dur !== 'number') return true;
  if (inst.dur <= 0) {
    if (state.familyMode) return true;
    events.push({ type: 'toast', key: 'toast.tool_broken', args: { item: tool } });
    return false;
  }
  weaponHit(state, tool, events);
  return true;
}

/**
 * S-a3f9d80 — a crafted bow / crossbow wears too, by 1 per arrow / bolt that really leaves (a draw under 0.3, no arrows or
 * a gentle-world crossbow spend nothing, so the wear is applied after the loose: `shotWear`). Broken: `shotReady` refuses
 * the shot in Classic / Hardcore with the same «tool broken» toast as the sling (the COMBAT line explains the repair tap);
 * Family still shoots and stops wearing. Starting / plain bows carry no instance and never wear.
 */
export const SHOT_WEAR_TOOLS: ReadonlySet<string> = new Set(['bow', 'crossbow']);

/** Before the loose: false when a broken bow / crossbow must not shoot (not Family). Nothing is spent. */
export function shotReady(state: GameState, tool: string | null | undefined, events: GameEvent[]): boolean {
  if (!tool || !SHOT_WEAR_TOOLS.has(tool)) return true;
  const inst = toolInstance(state, tool);
  if (!inst || typeof inst.dur !== 'number' || inst.dur > 0 || state.familyMode) return true;
  events.push({ type: 'toast', key: 'toast.tool_broken', args: { item: tool } });
  return false;
}

/** After the loose: the shot wears the bow / crossbow by 1 (ITEMS weaponHit: 25 % / 10 % / broke toasts). */
export function shotWear(state: GameState, tool: string | null | undefined, events: GameEvent[]): void {
  if (!tool || !SHOT_WEAR_TOOLS.has(tool)) return;
  const inst = toolInstance(state, tool);
  if (!inst || typeof inst.dur !== 'number' || inst.dur <= 0) return;
  weaponHit(state, tool, events);
}
