import balanceJson from '../data/balance.json';
import { levelPower } from './progression.ts';

export const BALANCE = balanceJson;

export interface LevelStats {
  maxHp: number;
  maxStamina: number;
  maxLp: number;
  regenMul: number;
  decayMul: number;
  bagSlots: number;
  gatherBonus: number;
}

/** Valid level (integer >= 1). PROGRESSION-2: there is NO level ceiling any more; `levelCap` in balance.json is legacy only. */
export function clampLevel(level: number): number {
  return Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
}

/** Stats by level from PROGRESSION-2 levelPower (diminishing returns, finite ceiling per stat). The one export combat reads. */
export function levelStats(level: number): LevelStats {
  const p = levelPower(clampLevel(level));
  return {
    maxHp: p.maxHp,
    maxStamina: p.maxStamina,
    maxLp: p.maxLp,
    regenMul: p.regenMul,
    decayMul: p.decayMul,
    bagSlots: p.bagSlots,
    gatherBonus: p.gatherBonus,
  };
}
