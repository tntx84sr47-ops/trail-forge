/** Timed gathering (owner rule, Claude): work takes time, a tap is one full cycle (≥1 s), holding continues.
 *  Level 1 + basic tool = 1 wood per second. Higher character level (PROGRESSION-2, no ceiling, diminishing) and tool tier → faster and more. */
import { BALANCE } from './balance.ts';
import type { ResourceKind } from './data.ts';
import { levelPower } from './progression.ts';
import type { GameEvent, GameState, ResourceNode } from './types.ts';
import { regionAt } from './world/regions.ts';
import type { RegionId } from './world/map-data.ts';

export type GatherTool = 'axe' | 'pick' | 'sickle';
export const GATHER_TOOLS: GatherTool[] = ['axe', 'pick', 'sickle'];

export interface WorkState {
  /** 'Not enough labor' toast already shown for this work session. */
  tiredWarned?: boolean;
  /** ITEMS B3: tool-tier toast already shown this session; last cycle hit the weak spot. */
  tierWarned?: boolean;
  weak?: boolean;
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

// ==== ITEMS B3 (T-28 rest): node tiers, regional yields, weak spots — pure + one cycle hook ====================================


/** Node tier: scrap veins are harder (2); stone and scrap on the upland ridge are one tier harder. Trees/fiber/carcass stay 1. */
const BASE_TIER: Partial<Record<ResourceKind, number>> = { scrap: 2 };
export function nodeTier(kind: ResourceKind, x: number, z: number): number {
  const base = BASE_TIER[kind] ?? 1;
  return base + ((kind === 'stone' || kind === 'scrap') && regionAt(x, z).id === 'ridge' ? 1 : 0);
}

/** Regional yield table (reads the world map through regionAt; never edits it). Only bonuses (≥ 1): no region makes the game poorer. */
export const REGION_YIELD: Record<RegionId, Partial<Record<ResourceKind, number>>> = {
  lake: { fiber: 1.1 },
  forest: { tree: 1.25 },
  meadow: { fiber: 1.25 },
  ridge: { stone: 1.3, scrap: 1.25 },
  lighthouse: { fiber: 1.15, scrap: 1.1 },
};
export const regionYield = (kind: ResourceKind, x: number, z: number): number => REGION_YIELD[regionAt(x, z).id]?.[kind] ?? 1;

/** Tool tier vs node tier: 0 ok; 1 slow; 2+ blocked in Classic/Hardcore, slow in Family (never a dead end for kids). */
export const TIER_SLOW = 0.5;
export function tierGate(toolTierN: number, nodeTierN: number, family: boolean): { speed: number; gap: number } {
  const gap = nodeTierN - Math.max(1, Math.floor(toolTierN));
  if (gap <= 0) return { speed: 1, gap: 0 };
  if (gap >= 2 && !family) return { speed: 0, gap };
  return { speed: TIER_SLOW, gap };
}

/** Deterministic weak spot of a node: a direction around it (radians, atan2(dz, dx) convention), from the node id only. */
export function weakSpotAngle(nodeId: string): number {
  let h = 2166136261;
  for (let i = 0; i < nodeId.length; i++) h = Math.imul(h ^ nodeId.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); // avalanche: ids like t1, t2 land far apart
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}
export const WEAK_ARC = (35 * Math.PI) / 180;
export const WEAK_YIELD = 1.5;
export const WEAK_SPEED = 1.25;
/** Where the player stands relative to the weak spot: on = in the arc; dir = which way to walk round (+1 ccw, −1 cw). */
export function weakSpotHint(node: Pick<ResourceNode, 'id' | 'x' | 'z'>, px: number, pz: number): { on: boolean; off: number; dir: -1 | 0 | 1 } {
  const a = Math.atan2(pz - node.z, px - node.x);
  let d = weakSpotAngle(node.id) - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const on = Math.abs(d) <= WEAK_ARC;
  return { on, off: Math.abs(d), dir: on ? 0 : d > 0 ? 1 : -1 };
}

/** One gather cycle's node multipliers (the create-game hook). Toasts once per work session; marks w.weak for the HUD chip. */
export function nodeCycle(state: GameState, node: ResourceNode, tool: string, events: GameEvent[]): { speed: number; yield: number } {
  const w = state.player.work;
  const gate = tierGate(state.toolLevels[tool as never] ?? 1, nodeTier(node.kind, node.x, node.z), !!state.familyMode);
  if (gate.gap > 0 && w && !w.tierWarned) {
    w.tierWarned = true;
    const need = nodeTier(node.kind, node.x, node.z);
    events.push({ type: 'toast', key: gate.speed ? 'toast.tool_weak' : 'toast.tool_too_weak', args: { item: tool, tier: need } });
  }
  if (!gate.speed) return { speed: 0, yield: 0 };
  const ws = weakSpotHint(node, state.player.position.x, state.player.position.z);
  if (w) w.weak = ws.on;
  return { speed: gate.speed * (ws.on ? WEAK_SPEED : 1), yield: regionYield(node.kind, node.x, node.z) * (ws.on ? WEAK_YIELD : 1) };
}
