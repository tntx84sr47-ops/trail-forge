/**
 * CRAFT-2 stage 1 (LEAD-2, owner 2026-12-07): "if I have tier-1 resources (logs) that can be turned into planks for
 * something else, show right away everything that can be made — including by re-crafting other resources — and let me tap
 * once so the hero crafts the whole chain."
 *
 * planChain: works out, from what is in the bag, every intermediate craft needed for a recipe (logs → planks → crate),
 * in dependency order, with the stations and labor it needs. It never spends anything; it reads the bag.
 * startChain (command `craftChain`): queues every step that can be paid now; the rest waits in `craftChain` and is queued
 * by chainTick as soon as the earlier steps have delivered their output. Materials are only ever taken by the normal
 * queue (craftEnqueue), so reservations, refunds and grades stay exactly as ITEMS designed them.
 */
import { RECIPES, type Recipe } from './data.ts';
import { plainTotal } from './inventory.ts';
import { recipeLocked, recipeShown, recipeSingle, craftBatchCap, recipeOutputId } from './craft.ts';
import { craftEnqueue, craftQueueCap } from './craft-queue.ts';
import { nearStation } from './hints.ts';
import type { GameEvent, GameState } from './types.ts';

export type ChainStep = { recipeId: string; qty: number };
export type ChainPlan = {
  ok: boolean;
  /** steps in the order they must run; the last one is the asked recipe */
  steps: ChainStep[];
  /** raw materials still missing (nothing can make them from the bag) */
  missing: Record<string, number>;
  /** stations the steps use */
  stations: string[];
  /** stations needed but not in reach right now */
  farStations: string[];
  labor: number;
};
type ChainState = GameState & { craftChain?: ChainStep[] };

const MAX_DEPTH = 4;

/** The recipe that makes an item (first unlocked, shown, non-placed one), or undefined. */
export function producerOf(state: GameState, itemId: string): Recipe | undefined {
  return RECIPES.find((r) => r.output === itemId && !recipeSingle(r) && recipeShown(state, r) && !recipeLocked(state, r) && (r.qty ?? 1) > 0);
}

/** Plan the whole chain for `qty` crafts of a recipe from what the bag holds now. Pure: reads state, changes nothing. */
export function planChain(state: GameState, recipeId: string, qty = 1): ChainPlan {
  const root = RECIPES.find((r) => r.id === recipeId);
  const plan: ChainPlan = { ok: false, steps: [], missing: {}, stations: [], farStations: [], labor: 0 };
  if (!root || recipeLocked(state, root)) return plan;
  const avail = new Map<string, number>();
  const have = (id: string) => { if (!avail.has(id)) avail.set(id, plainTotal(state.inventory, id)); return avail.get(id)!; };
  const steps: ChainStep[] = [];

  const need = (r: Recipe, batches: number, depth: number, path: Set<string>): void => {
    for (const [id, per] of Object.entries(r.cost)) {
      const want = (per ?? 0) * batches;
      if (want <= 0) continue;
      const got = Math.min(have(id), want);
      avail.set(id, have(id) - got);
      let short = want - got;
      if (short <= 0) continue;
      const pr = depth < MAX_DEPTH ? producerOf(state, id) : undefined;
      if (!pr || path.has(pr.id)) { plan.missing[id] = (plan.missing[id] ?? 0) + short; continue; }
      const per1 = pr.qty ?? 1;
      const b = Math.ceil(short / per1);
      path.add(pr.id);
      need(pr, b, depth + 1, path);
      path.delete(pr.id);
      steps.push({ recipeId: pr.id, qty: b });
      const surplus = b * per1 - short;
      short = 0;
      if (surplus > 0) avail.set(id, have(id) + surplus);
    }
  };
  need(root, qty, 0, new Set([root.id]));
  steps.push({ recipeId: root.id, qty });

  // merge repeated steps of the same recipe that ended up adjacent; keep order otherwise
  const merged: ChainStep[] = [];
  for (const s of steps) {
    const last = merged[merged.length - 1];
    if (last && last.recipeId === s.recipeId) last.qty += s.qty; else merged.push({ ...s });
  }
  plan.steps = merged;
  const st = new Set<string>();
  for (const s of merged) {
    const r = RECIPES.find((x) => x.id === s.recipeId)!;
    st.add(r.meta?.station ?? 'none');
    plan.labor += (r.meta?.labor ?? 0) * s.qty;
  }
  plan.stations = [...st].filter((s) => s !== 'none');
  plan.farStations = plan.stations.filter((s) => !nearStation(state, s));
  plan.ok = Object.keys(plan.missing).length === 0 && plan.labor <= (state.labor?.points ?? 0) && merged.every((s) => s.qty <= craftBatchCap(RECIPES.find((x) => x.id === s.recipeId)!) || recipeSingle(RECIPES.find((x) => x.id === s.recipeId)!));
  return plan;
}

/** Recipes that cannot be made straight from the bag but CAN by first re-crafting what is in it (the "⛓" list). */
export function chainCraftable(state: GameState): { recipeId: string; steps: number; farStations: string[] }[] {
  const out: { recipeId: string; steps: number; farStations: string[] }[] = [];
  for (const r of RECIPES) {
    if (recipeLocked(state, r) || !recipeShown(state, r)) continue;
    const direct = Object.entries(r.cost).every(([id, n]) => plainTotal(state.inventory, id) >= (n ?? 0));
    if (direct) continue;
    const p = planChain(state, r.id, 1);
    if (p.ok && p.steps.length > 1) out.push({ recipeId: r.id, steps: p.steps.length, farStations: p.farStations });
  }
  return out;
}

/** Command `craftChain`: queue what can be paid now, keep the rest for chainTick. */
export function startChain(state: GameState, cmd: { recipeId?: unknown; qty?: unknown }, events: GameEvent[]): boolean {
  const s = state as ChainState;
  const plan = planChain(state, String(cmd.recipeId ?? ''), Math.max(1, Math.floor(Number(cmd.qty ?? 1)) || 1));
  if (!plan.ok) { events.push({ type: 'toast', key: 'toast.need' }); return false; }
  if (plan.farStations.length) { events.push({ type: 'toast', key: 'toast.craft_station', args: { station: plan.farStations[0]! } }); return false; }
  if (state.craftQueue.length + plan.steps.length > craftQueueCap(state)) { events.push({ type: 'toast', key: 'toast.craft_queue_full' }); return false; }
  s.craftChain = plan.steps.map((x) => ({ ...x }));
  pump(s, events);
  return true;
}

/** Queue the next waiting step once the bag holds what it needs (earlier steps delivered). */
export function chainTick(state: GameState, events: GameEvent[]): void {
  const s = state as ChainState;
  if (!s.craftChain?.length) return;
  pump(s, events);
  // nothing running and the next step still cannot be paid: the chain is over (materials were used elsewhere)
  if (s.craftChain.length && state.craftQueue.length === 0) {
    const next = RECIPES.find((r) => r.id === s.craftChain![0]!.recipeId);
    if (!next || !payable(state, next, s.craftChain[0]!.qty)) { s.craftChain = []; events.push({ type: 'toast', key: 'toast.need' }); }
  }
}

function payable(state: GameState, r: Recipe, qty: number): boolean {
  return Object.entries(r.cost).every(([id, n]) => plainTotal(state.inventory, id) >= (n ?? 0) * qty);
}

function pump(s: ChainState, events: GameEvent[]): void {
  while (s.craftChain?.length) {
    const step = s.craftChain[0]!;
    const r = RECIPES.find((x) => x.id === step.recipeId);
    if (!r) { s.craftChain.shift(); continue; }
    if (!payable(s, r, step.qty)) return; // waits for an earlier step to deliver
    const quiet: GameEvent[] = [];
    if (!craftEnqueue(s, { recipeId: r.id, qty: step.qty }, quiet)) { s.craftChain = []; events.push(...quiet); return; }
    s.craftChain.shift();
    if (!s.craftChain.length) events.push({ type: 'toast', key: 'toast.craft_queued' });
  }
}

/** For the window: one readable line per step ("3× planks → 1× crate"). */
export const chainOutputs = (plan: ChainPlan) => plan.steps.map((s) => ({ ...s, out: recipeOutputId(RECIPES.find((r) => r.id === s.recipeId)!) }));
