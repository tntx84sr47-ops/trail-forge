import type { GameState } from './types.ts';
import { hintsFor } from './hints.ts';
import { DROP_FOR, ITEMS, RECIPES, type ItemId } from './data.ts';
import { itemQty } from './inventory.ts';
import { storyPin } from './story.ts';

const RAW_ITEMS = new Set<string>(Object.values(DROP_FOR).map((d) => d.id));

/** Raw gatherable items still needed (through intermediate recipes) to cover `missing`. */
function rawNeeds(state: GameState, missing: ItemId[], depth = 0, seen = new Set<string>()): Set<ItemId> {
  const out = new Set<ItemId>();
  for (const id of missing) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (RAW_ITEMS.has(id)) {
      out.add(id);
      continue;
    }
    if (depth >= 3) continue;
    const r = RECIPES.find((x) => x.output === id);
    if (!r) continue;
    const sub = (Object.keys(r.cost) as ItemId[]).filter((c) => itemQty(state.inventory, c) < (r.cost[c] ?? 0));
    for (const x of rawNeeds(state, sub, depth + 1, seen)) out.add(x);
  }
  return out;
}

export interface GoalMarker {
  id: string;
  kind: 'quest' | 'resource' | 'story';
  x: number;
  y: number;
  z: number;
  icon: string;
  label: { ru: string; en: string };
}

/**
 * H11: world markers for REAL goals only — an accepted village quest, or the
 * nearest gatherable node for the item the player pinned as a craft goal.
 * No goal, no markers.
 */
export function goalMarkers(state: GameState, heightAt?: (x: number, z: number) => number): GoalMarker[] {
  const out: GoalMarker[] = [];
  const q = state.activeQuest;
  if (q) {
    const v = state.villages.find((x) => x.id === q.villageId);
    if (v) {
      const y = heightAt ? heightAt(v.center.x, v.center.z) : state.player.position.y;
      out.push({
        id: `quest:${v.id}`,
        kind: 'quest',
        x: v.center.x,
        y,
        z: v.center.z,
        icon: '📜',
        label: { ru: v.name.ru, en: v.name.en },
      });
    }
  }
  const sp = storyPin(state);
  if (sp) {
    out.push({
      id: sp.id,
      kind: 'story',
      x: sp.x,
      y: heightAt ? heightAt(sp.x, sp.z) : state.player.position.y,
      z: sp.z,
      icon: sp.icon,
      label: sp.label,
    });
  }
  if (state.craftGoalId) {
    const goal = hintsFor(state, 'hero').goal;
    const missing = goal ? [...rawNeeds(state, Object.keys(goal.missing) as ItemId[])] : [];
    const p = state.player.position;
    let best: { node: (typeof state.resources)[number]; d: number; item: ItemId } | null = null;
    for (const n of state.resources) {
      if (n.hp <= 0) continue;
      const item = DROP_FOR[n.kind]?.id;
      if (!item || !missing.includes(item)) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (!best || d < best.d) best = { node: n, d, item };
    }
    if (best) {
      const meta = ITEMS[best.item];
      out.push({
        id: `res:${best.node.id}`,
        kind: 'resource',
        x: best.node.x,
        y: best.node.y,
        z: best.node.z,
        icon: meta?.icon ?? '📍',
        label: { ru: meta?.icon ?? '', en: meta?.icon ?? '' },
      });
    }
  }
  return out;
}
