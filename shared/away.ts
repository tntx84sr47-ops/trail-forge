import type { VillageStock } from './villages/types.ts';

/** K6: what happened while the player was away (3 game days at most are simulated). */
export interface AwayReport {
  awaySec: number;
  simSec: number;
  farmsReady: number;
  farmsTotal: number;
  laborGain: number;
  built: number;
  tiers: number;
  caravans: number;
  raids: number;
  repelled: number;
  wars: number;
  popDelta: number;
  stock: Pick<VillageStock, 'food' | 'wood' | 'stone' | 'coins'>;
}

export const AWAY_MIN_SEC = 180;
export const AWAY_DAY_SEC = 120;
export const AWAY_CAP_SEC = AWAY_DAY_SEC * 3;

export function awayEmpty(r: AwayReport): boolean {
  return (
    r.farmsReady === 0 &&
    r.built === 0 &&
    r.tiers === 0 &&
    r.caravans === 0 &&
    r.raids === 0 &&
    r.repelled === 0 &&
    r.wars === 0 &&
    r.popDelta === 0 &&
    r.laborGain < 1 &&
    Object.values(r.stock).every((v) => Math.abs(v) < 1)
  );
}

export function sumVillageStock(villages: { stock: VillageStock }[]): AwayReport['stock'] {
  const out = { food: 0, wood: 0, stone: 0, coins: 0 };
  for (const v of villages) {
    out.food += v.stock.food;
    out.wood += v.stock.wood;
    out.stone += v.stock.stone;
    out.coins += v.stock.coins;
  }
  return out;
}
