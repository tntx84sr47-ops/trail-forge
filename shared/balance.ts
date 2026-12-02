import balanceJson from '../data/balance.json';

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

export function clampLevel(level: number): number {
  return Math.max(1, Math.min(BALANCE.levelCap, Math.floor(level)));
}

export function levelStats(level: number): LevelStats {
  const L = clampLevel(level) - 1;
  const p = BALANCE.perLevel;
  return {
    maxHp: BALANCE.baseMax + p.maxHp * L,
    maxStamina: BALANCE.baseMax + p.maxStamina * L,
    maxLp: BALANCE.baseMax + p.maxLp * L,
    regenMul: 1 + (p.regenPct / 100) * L,
    decayMul: Math.pow(1 - p.decayDropPct / 100, L),
    bagSlots: BALANCE.bagSlotsBase + Math.floor(L / p.bagSlotEveryLevels),
    gatherBonus: (p.gatherSpeedPct / 100) * L,
  };
}
