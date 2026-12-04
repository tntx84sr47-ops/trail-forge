/** Timed gathering (owner rule, Claude): work takes time, a tap is one full cycle (≥1 s), holding continues.
 *  Level 1 + basic tool = 1 wood per second. Higher character level (PROGRESSION-2, no ceiling, diminishing) and tool tier → faster and more. */
import { BALANCE } from './balance.ts';
import type { ResourceKind } from './data.ts';
import { levelPower } from './progression.ts';

export type GatherTool = 'axe' | 'pick' | 'sickle';
export const GATHER_TOOLS: GatherTool[] = ['axe', 'pick', 'sickle'];

export interface WorkState {
  /** 'Not enough labor' toast already shown for this work session. */
  tiredWarned?: boolean;
  nodeId: string;
  kind: ResourceKind;
  /** Seconds into the current cycle. */
  t: number;
  /** Cycle length in seconds (≥ minCycleSec). */
  cycle: number;
  /** Seconds since the last action press / hold keep-alive. */
  sinceHold: number;
  /** Fractional carry of node units and of items. */
  carryUnits: number;
  carryItems: number;
  /** Items gathered during this work session (for the summary toast). */
  total: number;
  startX: number;
  startZ: number;
}

const G = BALANCE.gather;

export function toolTier(level: number) {
  const tiers = G.toolTiers;
  return tiers[Math.max(0, Math.min(tiers.length - 1, Math.floor(level) - 1))]!;
}

export function cycleSeconds(kind: ResourceKind): number {
  const rate = (G.unitsPerSec as Record<string, number>)[kind] ?? 1;
  return Math.max(G.minCycleSec, 1 / rate);
}

/** Node units removed per cycle (speed) and items received per unit (yield). */
/** PROGRESSION-2: character level speed/yield come from levelPower (diminishing, bounded): 1+2·m45 and 1+m55. */
export function cycleOutput(kind: ResourceKind, charLevel: number, toolLevel: number, helpers = 0) {
  const lp = levelPower(charLevel);
  const rate = (G.unitsPerSec as Record<string, number>)[kind] ?? 1;
  const tier = toolTier(toolLevel);
  const speed = lp.gatherSpeed * tier.speed * (1 + (G.helperSpeedPct / 100) * helpers);
  const yieldMul = lp.gatherYield + tier.yield;
  return { units: rate * cycleSeconds(kind) * speed, yieldMul };
}

export function upgradeCost(toolLevel: number): Record<string, number> | null {
  return (G.toolUpgradeCost[Math.floor(toolLevel)] as Record<string, number> | null | undefined) ?? null;
}
