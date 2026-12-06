/**
 * ITEMS IQ2 stage 2 — tool upgrades (axe / pick / sickle levels 1–5: speed ×1 → ×2.5, extra yield up to +60 %).
 *
 * Before: the core `upgradeTool` counted materials over ALL bag rows (graded ones too) but took them from the first plain
 * row only with `takeItem`, and raised the level whether or not the take worked — materials split over two rows (or a
 * graded stack) gave a free upgrade. No screen ever sent the command, so the levels were unreachable in play.
 *
 * Now (ITEMS command hook): all-or-nothing over plain rows (`takePlain`); levels 3+ need a working workbench in reach;
 * the costs from level 3 up use processed parts (iron rod / sheet, rivets, strap, resin, waxed leather) instead of piles
 * of stone and scrap, so the backbone materials of I1 have a real sink. The bag's tool card shows the next level's cost
 * and an Upgrade button (client/src/ui/panels/items-ui.ts).
 */
import { upgradeCost, GATHER_TOOLS } from './gather.ts';
import { plainTotal, takePlain } from './inventory.ts';
import type { GameEvent, GameState } from './types.ts';

/** From this level on, the upgrade is done at a workbench. */
export const UPGRADE_BENCH_FROM = 3;

export type UpgradeQuote = { tool: string; level: number; next: number; cost: Record<string, number>; missing: string[]; bench: boolean; benchOk: boolean } | null;

/** What the next level of a gather tool costs and what is missing (null: not a gather tool, or already top level). */
/** `hasBench`: is a working workbench in reach (repair.ts nearStationBuild; passed in so this module does not import repair.ts). */
export function upgradeQuote(state: GameState, tool: string, hasBench: (s: GameState) => boolean): UpgradeQuote {
  if (!(GATHER_TOOLS as readonly string[]).includes(tool)) return null;
  const level = Math.max(1, Math.floor(state.toolLevels?.[tool as never] ?? 1));
  const cost = upgradeCost(level);
  if (!cost) return null;
  const missing = Object.entries(cost).filter(([id, n]) => plainTotal(state.inventory, id) < n).map(([id]) => id);
  const bench = level + 1 >= UPGRADE_BENCH_FROM;
  const benchOk = !bench || hasBench(state);
  return { tool, level, next: level + 1, cost, missing, bench, benchOk };
}

export function upgradeTool(state: GameState, tool: unknown, events: GameEvent[], hasBench: (s: GameState) => boolean): boolean {
  const id = String(tool);
  if (!(GATHER_TOOLS as readonly string[]).includes(id)) return false;
  const q = upgradeQuote(state, id, hasBench);
  if (!q) {
    events.push({ type: 'toast', key: 'toast.tool_max' });
    return false;
  }
  if (!q.benchOk) {
    events.push({ type: 'toast', key: 'toast.upgrade_bench' });
    return false;
  }
  if (q.missing.length) {
    events.push({ type: 'toast', key: 'toast.need' });
    return false;
  }
  for (const [mat, n] of Object.entries(q.cost)) takePlain(state.inventory, mat, n);
  state.toolLevels[id as never] = q.next as never;
  state.toolDurability[id as never] = 100 as never; // as the core did: a fresh head
  events.push({ type: 'toast', key: 'toast.tool_upgraded', args: { tool: id, level: q.next } });
  return true;
}
