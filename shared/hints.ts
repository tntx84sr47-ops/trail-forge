import { ITEMS, RECIPES, type BuildId, type ItemId, type Recipe } from './data.ts';
import { itemQty } from './inventory.ts';
import { recipeIcon, recipeOutputId } from './craft.ts';
import type { GameState } from './types.ts';

/** Default homestead progression (owner A1). */
export const PROGRESSION_GOALS = [
  'campfire',
  'tent',
  'workbench',
  'cabin',
  'door_lock',
  'furnace',
  'crate',
  'farm_plot',
  'workbench_2',
  'lasso',
] as const;

export type ProgressionGoalId = (typeof PROGRESSION_GOALS)[number];

export const GOAL_META: Record<
  ProgressionGoalId,
  { icon: string; labelRu: string; labelEn: string; build?: BuildId; item?: ItemId }
> = {
  campfire: { icon: '🔥', labelRu: 'Костёр', labelEn: 'Campfire', build: 'campfire' },
  tent: { icon: '🛖', labelRu: 'Палатка', labelEn: 'Tent', build: 'tent' },
  workbench: { icon: '🛠️', labelRu: 'Верстак', labelEn: 'Workbench', build: 'workbench' },
  cabin: { icon: '🏠', labelRu: 'Хижина', labelEn: 'Cabin', build: 'cabin' },
  door_lock: { icon: '🚪', labelRu: 'Дверь с замком', labelEn: 'Locked door', build: 'door' },
  furnace: { icon: '♨️', labelRu: 'Печь', labelEn: 'Furnace', build: 'furnace' },
  crate: { icon: '🗃️', labelRu: 'Ящик', labelEn: 'Crate', build: 'crate' },
  farm_plot: { icon: '🪴', labelRu: 'Грядка', labelEn: 'Farm plot' },
  workbench_2: { icon: '🧰', labelRu: 'Верстак 2', labelEn: 'Workbench II', build: 'workbench_2' },
  lasso: { icon: '➰', labelRu: 'Лассо / лошадь', labelEn: 'Lasso / horse', item: 'lasso' },
};

export interface CraftableHint {
  recipeId: string;
  id: string;
  icon: string;
  label: string;
  /** Goal that is fully affordable — shown under «can craft» with ✓ */
  ready?: boolean;
}

export interface GoalHint {
  id: string;
  icon: string;
  label: string;
  /** Present for local player; omitted/empty for others. */
  have: Partial<Record<ItemId, number>>;
  need: Partial<Record<ItemId, number>>;
  missing: Partial<Record<ItemId, number>>;
}

export interface HintsResult {
  craftable: CraftableHint[];
  goal: GoalHint | null;
}

export const STATION_BUILDS: Record<string, BuildId[]> = { // exported for CRAFT-2 station staging (LEAD)
  none: [],
  campfire: ['campfire'],
  workbench: ['workbench', 'workbench_2', 'workbench_3'],
  workbench_2: ['workbench_2', 'workbench_3'],
  furnace: ['furnace'],
};

export function recipeForGoal(goalId: string): Recipe | undefined {
  return RECIPES.find((r) => r.meta?.goalId === goalId);
}

export function nearStation(state: GameState, station: string | undefined, radius = 10): boolean {
  const kind = station ?? 'none';
  if (kind === 'none') return true;
  const ids = STATION_BUILDS[kind] ?? [];
  if (!ids.length) return true;
  const p = state.player.position;
  return state.builds.some((b) => ids.includes(b.id) && Math.hypot(b.x - p.x, b.z - p.z) <= radius);
}

export function canAfford(state: GameState, cost: Partial<Record<ItemId, number>>): boolean {
  return Object.entries(cost).every(([id, need]) => itemQty(state.inventory, id as ItemId) >= (need ?? 0));
}

export function costBreakdown(state: GameState, cost: Partial<Record<ItemId, number>>) {
  const have: Partial<Record<ItemId, number>> = {};
  const need: Partial<Record<ItemId, number>> = {};
  const missing: Partial<Record<ItemId, number>> = {};
  for (const [id, n] of Object.entries(cost)) {
    const key = id as ItemId;
    const needN = n ?? 0;
    const haveN = itemQty(state.inventory, key);
    need[key] = needN;
    have[key] = haveN;
    if (haveN < needN) missing[key] = needN - haveN;
  }
  return { have, need, missing };
}

export function goalSatisfied(state: GameState, goalId: ProgressionGoalId): boolean {
  const meta = GOAL_META[goalId];
  if (goalId === 'farm_plot') return state.farms.length > 0;
  if (goalId === 'lasso') {
    const hasLasso = itemQty(state.inventory, 'lasso') > 0 || state.hotbar.includes('lasso');
    const hasHorse = state.horses.some((h) => h.tamed);
    return hasLasso && hasHorse;
  }
  if (goalId === 'door_lock') {
    return state.builds.some((b) => b.id === 'door');
  }
  if (meta.build) return state.builds.some((b) => b.id === meta.build);
  return false;
}

export function defaultGoalId(state: GameState): ProgressionGoalId {
  for (const id of PROGRESSION_GOALS) {
    if (!goalSatisfied(state, id)) return id;
  }
  return PROGRESSION_GOALS[PROGRESSION_GOALS.length - 1]!;
}

export function resolveGoalId(state: GameState): ProgressionGoalId {
  const pinned = state.craftGoalId as ProgressionGoalId | null;
  if (pinned && (PROGRESSION_GOALS as readonly string[]).includes(pinned)) {
    return pinned;
  }
  return defaultGoalId(state);
}

export function formatGoalLine(goal: GoalHint, _locale: 'ru' | 'en' = 'ru'): string {
  const parts = Object.keys(goal.need).map((id) => {
    const icon = ITEMS[id as ItemId]?.icon ?? id;
    const h = goal.have[id as ItemId] ?? 0;
    const n = goal.need[id as ItemId] ?? 0;
    const ok = h >= n;
    return ok ? `${icon}${h}/${n}` : `${icon}${h}/${n}`;
  });
  const miss = Object.keys(goal.missing).map((id) => {
    const icon = ITEMS[id as ItemId]?.icon ?? id;
    return `${icon}${goal.missing[id as ItemId]}`;
  });
  const head = `${goal.icon} ${goal.label}: ${parts.join(' ')}`;
  if (!miss.length) return `${head} ✓`;
  // missing amounts are marked for HUD (red via data-miss); keep text for tests
  return `${head} → ${miss.join(' ')}`;
}

/** Local player id used by single-player / __tf. */
export const LOCAL_PLAYER_ID = 'local';

/**
 * Craft-hint thought cloud data (A1).
 * For non-local playerId: craftable=[], goal has id/icon/label only (no resource numbers).
 */
export function hintsFor(state: GameState, playerId: string, locale: 'ru' | 'en' = 'ru'): HintsResult {
  const isLocal = playerId === LOCAL_PLAYER_ID || playerId === state.player.id || playerId === 'hero';
  let goalId = resolveGoalId(state);
  const labelOf = (id: ProgressionGoalId) =>
    locale === 'en' ? GOAL_META[id].labelEn : GOAL_META[id].labelRu;

  if (!isLocal) {
    const meta = GOAL_META[goalId];
    return {
      craftable: [],
      goal: {
        id: goalId,
        icon: meta.icon,
        label: labelOf(goalId),
        have: {},
        need: {},
        missing: {},
      },
    };
  }

  const craftable: CraftableHint[] = [];
  for (const r of RECIPES) {
    if (!canAfford(state, r.cost)) continue;
    if (!nearStation(state, r.meta?.station ?? 'none')) continue;
    const labor = r.meta?.labor ?? 0;
    if (labor > 0 && state.labor.points < labor) continue;
    const icon = recipeIcon(r);
    const gid = r.meta?.goalId as ProgressionGoalId | undefined;
    const label = gid && GOAL_META[gid] ? labelOf(gid) : recipeOutputId(r); // ==== ITEMS ==== I-C1: craft_sleeping_bag goalId "bed" has no GOAL_META (crashed the HUD)
    craftable.push({ recipeId: r.id, id: r.meta?.goalId ?? r.output, icon, label });
  }

  // F5: if current goal is affordable, show it under «can» with ✓ and advance goal line
  {
    const curRecipe = recipeForGoal(goalId);
    if (
      curRecipe &&
      !goalSatisfied(state, goalId) &&
      canAfford(state, curRecipe.cost) &&
      nearStation(state, curRecipe.meta?.station ?? 'none')
    ) {
      const meta = GOAL_META[goalId];
      const existing = craftable.find((c) => c.id === goalId);
      if (existing) {
        existing.ready = true;
        // Pull ready goal to front so slice(0,6) cannot drop it
        craftable.splice(craftable.indexOf(existing), 1);
        craftable.unshift(existing);
      } else {
        craftable.unshift({
          recipeId: curRecipe.id,
          id: goalId,
          icon: meta.icon,
          label: labelOf(goalId),
          ready: true,
        });
      }
      const idx = PROGRESSION_GOALS.indexOf(goalId);
      for (let i = 1; i < PROGRESSION_GOALS.length; i++) {
        const next = PROGRESSION_GOALS[(idx + i) % PROGRESSION_GOALS.length]!;
        if (!goalSatisfied(state, next)) {
          goalId = next;
          break;
        }
      }
    }
  }

  const recipe = recipeForGoal(goalId);
  const cost = recipe?.cost ?? {};
  const { have, need, missing } = costBreakdown(state, cost);
  const meta = GOAL_META[goalId];
  // Prefer ready progression crafts at the front of the cloud
  craftable.sort((a, b) => Number(!!b.ready) - Number(!!a.ready));
  return {
    craftable: craftable.slice(0, 6),
    goal: {
      id: goalId,
      icon: meta.icon,
      label: labelOf(goalId),
      have,
      need,
      missing,
    },
  };
}

export function nextPinnedGoal(state: GameState): ProgressionGoalId {
  const cur = resolveGoalId(state);
  const i = PROGRESSION_GOALS.indexOf(cur);
  return PROGRESSION_GOALS[(i + 1) % PROGRESSION_GOALS.length]!;
}
