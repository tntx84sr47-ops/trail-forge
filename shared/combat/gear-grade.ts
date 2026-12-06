/**
 * COMBAT CQ3 stage 1 — the held weapon's grade counts in combat (coord/QA.md CQ3: functional gear diversity, no linear
 * damage inflation, Family safety).
 *
 * Before: a common and a legendary axe hit for the same 18 (create-game playerMeleeDamage reads the tool type only), and
 * a better sling or bow threw no harder. Now the hit is scaled by ITEMS' own grade effect (`effectMult`, quality.ts:
 * ×1.00 common … ×1.22 legendary; a broken tool gives no bonus — and melee already falls back to bare hands). The numbers
 * stay ITEMS'; COMBAT only applies them, the same factor gear stats use. It multiplies, never adds, and it is capped by
 * the grade table, so it cannot inflate with level. Family / Classic: it scales calm only (a better sling calms a little
 * faster); nobody is harmed there.
 */
import type { GameState } from '../types.ts';
import { effectMult, type Grade } from '../quality.ts';
import { toolInstance } from '../repair.ts';

/** Grade factor of the crafted instance of `tool` the active member holds (1 for starter tools / no instance). */
export function heldGradeMul(state: GameState, tool: string | null | undefined): number {
  if (!tool) return 1;
  const inst = toolInstance(state, tool);
  if (!inst) return 1;
  return effectMult(((inst.g ?? 0) as Grade), typeof inst.dur === 'number' ? inst.dur : 1);
}
