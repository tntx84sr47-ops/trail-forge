/**
 * LEAD G-6 (docs/design/GUILD-ECONOMY-1.md) — STANDING in a village: the family's relation with it (0..100, already raised by
 * trade, delivered goods and finished wishes) gets a name and perks. Read-only: no new numbers are saved.
 *   0 Stranger · 20 Acquaintance · 40 Friend (+10 % on wishes) · 60 Trusted (+20 %, one more wish) · 80 Elder's friend
 *   (+20 %, a seat on the council: chooses the first wish of each period).
 * The extra pay comes from the village's own treasury like every wish (nothing is minted).
 */
import type { GameState } from './types.ts';

export const STANDING_AT = [0, 20, 40, 60, 80] as const;
export const STANDING_KEYS = ['stranger', 'acquaintance', 'friend', 'trusted', 'elder'] as const;
export const PAY_MUL = [1, 1, 1.1, 1.2, 1.2] as const;
export const TRUST_LEVEL = 3;
export const COUNCIL_LEVEL = 4;

export interface Standing {
  level: number;
  key: (typeof STANDING_KEYS)[number];
  rel: number;
  /** Relation needed for the next level (null at the top). */
  next: number | null;
  payMul: number;
}

export function standingOf(state: GameState, villageId: string): Standing {
  const rel = Math.max(0, Math.min(100, Number(state.villages?.find((v) => v.id === villageId)?.relations?.player) || 0));
  let level = 0;
  for (let i = 0; i < STANDING_AT.length; i++) if (rel >= STANDING_AT[i]!) level = i;
  return { level, key: STANDING_KEYS[level]!, rel, next: level >= STANDING_AT.length - 1 ? null : STANDING_AT[level + 1]!, payMul: PAY_MUL[level]! };
}
