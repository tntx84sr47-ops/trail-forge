/**
 * ITEMS I-B2 — one weapon / tool stat sheet for every screen (bag tooltip, item card, COMBAT's HUD chip), read from the tables
 * the rules use — never a copy of a number:
 *  - gathering: data/balance.json gather.toolTiers by tool level (shared/gather.ts toolTier), the resource kinds the tool works
 *    (data TOOL_FOR), the next upgrade's cost (gather.upgradeCost);
 *  - durability: shared/repair.ts itemMax (base × grade × variant), so grades are visible as the max condition they give;
 *  - weight: shared/weight.ts;
 *  - fight: COMBAT's shared/combat/weapon-info.ts weaponInfo (data/ranged.json for ranged tools, melee in Hardcore only).
 * What a grade changes is stated, not guessed: for gathering tools the grade raises durability (and resale value); it does not
 * change gathering speed — speed and yield come from the tool level (upgrades). Gear grades scale gear stats (quality.ts).
 */
import { TOOL_FOR, type ResourceKind } from './data.ts';
import { toolTier, upgradeCost } from './gather.ts';
import { isDurable, itemMax } from './repair.ts';
import { GRADE_DURABILITY, type Grade } from './quality.ts';
import { unitWeight } from './weight.ts';
import { weaponInfo, type WeaponInfo } from './combat/weapon-info.ts';

export interface ToolSheet {
  id: string;
  /** Tool level (1–5, upgrades) and what it gives when gathering; null when the item gathers nothing. */
  level: number;
  gather: { kinds: ResourceKind[]; speed: number; yieldBonus: number } | null;
  /** What the next level gives (null at max level or for non-gathering items). */
  next: { speed: number; yieldBonus: number } | null;
  /** Durability: the max at this grade and at every grade (so a player sees what a better grade gives). */
  durability: { max: number; byGrade: number[] } | null;
  grade: Grade;
  weightKg: number;
  /** Fight stats in the current mode (null in gentle worlds for tools that do not fight there). */
  fight: WeaponInfo | null;
  /** Next level's materials (null at max level or for non-upgradable items). */
  upgrade: Record<string, number> | null;
}

export function toolSheet(id: string, opts: { level?: number; g?: number; sg?: string; hardcore?: boolean } = {}): ToolSheet {
  const level = Math.max(1, Math.floor(opts.level ?? 1));
  const grade = Math.max(0, Math.min(4, Math.floor(opts.g ?? 0))) as Grade;
  const kinds = (Object.keys(TOOL_FOR) as ResourceKind[]).filter((k) => TOOL_FOR[k] === id);
  const tier = toolTier(level);
  const durable = isDurable(id);
  return {
    id,
    level,
    gather: kinds.length ? { kinds, speed: tier.speed, yieldBonus: tier.yield } : null,
    next: kinds.length && upgradeCost(level) ? { speed: toolTier(level + 1).speed, yieldBonus: toolTier(level + 1).yield } : null,
    durability: durable ? { max: itemMax(id, grade, opts.sg), byGrade: GRADE_DURABILITY.map((_, gi) => itemMax(id, gi as Grade, opts.sg)) } : null,
    grade,
    weightKg: unitWeight(id),
    fight: weaponInfo(id, !!opts.hardcore),
    upgrade: kinds.length ? upgradeCost(level) : null,
  };
}
