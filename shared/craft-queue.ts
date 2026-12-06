/**
 * ITEMS IQ1 — craft queue and batches (owner allocation 2026-12-06: "queue presently 5, batch 20; design generous scalable
 * queue/batch, reservations/refunds, persistence, concurrency, actual UI").
 *
 * Before IQ1 the core `craftQueue` / `craftCancel` cases in create-game.ts:
 *  - had 5 slots and 20 per batch for every recipe (a stack of 100 planks took five trips to the menu);
 *  - checked materials on the first plain bag row only, so goods split over two rows read as "not enough";
 *  - took labor at enqueue but never gave it back on cancel;
 *  - refunded the whole batch on cancel even when most of it was already made (the finished part was lost as goods);
 *  - kept the queue out of the save code, so materials taken by queued jobs vanished on reload.
 *
 * Now (handled from the ITEMS command hook in repair.ts, so the hot file is not touched):
 *  - slots: CRAFT_QUEUE_BASE + CRAFT_QUEUE_PER_TIER × the tier of the best working workbench in reach (8 → 14);
 *  - batch: durable outputs (tools, clothes, saddles — each a unique graded row) up to CRAFT_BATCH_DURABLE, stackable
 *    goods up to CRAFT_BATCH_STACK, placed objects / farm plots 1;
 *  - each job records exactly what it reserved (`paid`, `labor`), and cancel returns exactly that, minus the units
 *    already finished — those are delivered: the job is trimmed to the finished count and completes on the next tick;
 *  - `craftMove` moves a waiting job up or down (the running head keeps its progress when it is moved);
 *  - the queue is saved and restored with its reservations (`cleanCraftQueue` drops anything malformed).
 * Every member of a room has their own queue (craftQueue is a slice key), so jobs never mix between players.
 */
import { RECIPES, type ItemId, type Recipe } from './data.ts';
import { plainTotal, takePlain, addItem } from './inventory.ts';
import { recipeSingle, recipeTime, recipeLocked, craftBatchCap } from './craft.ts';
import { nearStation } from './hints.ts';
import type { GameEvent, GameState } from './types.ts';

export const CRAFT_QUEUE_BASE = 8;
export const CRAFT_QUEUE_PER_TIER = 2;

export type CraftJob = GameState['craftQueue'][number] & {
  /** materials reserved for the whole batch (item id → units) */
  paid?: Record<string, number>;
  /** labor points reserved for the whole batch */
  labor?: number;
};
export type CraftMoveCommand = { type: 'craftMove'; index: number; to: number };

/** Highest workbench tier standing (and working) within reach; 0 without one. Pure read of the builds. */
function benchTier(state: GameState): number {
  const p = state.player.position;
  let t = 0;
  for (const b of state.builds ?? []) {
    const tier = b.id === 'workbench' ? 1 : b.id === 'workbench_2' ? 2 : b.id === 'workbench_3' ? 3 : 0;
    if (!tier || tier <= t) continue;
    if ((b as { sdur?: number }).sdur === 0) continue; // a broken bench does not count
    if (Math.hypot(b.x - p.x, b.z - p.z) <= 10) t = tier;
  }
  return t;
}

/** How many jobs the queue can hold right now. */
export function craftQueueCap(state: GameState): number {
  return CRAFT_QUEUE_BASE + CRAFT_QUEUE_PER_TIER * benchTier(state);
}

/** Exact reservation of one batch: material units and labor. */
export function batchCost(r: Recipe, qty: number): { paid: Record<string, number>; labor: number } {
  const paid: Record<string, number> = {};
  for (const [id, v] of Object.entries(r.cost)) if ((v ?? 0) > 0) paid[id] = (v ?? 0) * qty;
  return { paid, labor: (r.meta?.labor ?? 0) * qty };
}

/** The core enqueue rules, with a scalable cap and an exact reservation. Toast keys are the ones the core used. */
export function craftEnqueue(state: GameState, cmd: Record<string, unknown>, events: GameEvent[]): boolean {
  const r = RECIPES.find((x) => x.id === cmd.recipeId);
  if (!r) return false;
  if (recipeLocked(state, r)) {
    events.push({ type: 'toast', key: 'toast.craft_locked' });
    return false;
  }
  const station = r.meta?.station ?? 'none';
  if (!nearStation(state, station)) {
    events.push({ type: 'toast', key: 'toast.craft_station', args: { station } });
    return false;
  }
  if (state.craftQueue.length >= craftQueueCap(state)) {
    events.push({ type: 'toast', key: 'toast.craft_queue_full' });
    return false;
  }
  const want = Math.floor(Number(cmd.qty ?? 1));
  const qty = recipeSingle(r) ? 1 : Math.max(1, Math.min(craftBatchCap(r), Number.isFinite(want) ? want : 1));
  const { paid, labor } = batchCost(r, qty);
  if (labor > 0 && state.labor.points < labor) {
    events.push({ type: 'toast', key: 'toast.labor_low' });
    return false;
  }
  if (!Object.entries(paid).every(([id, n]) => plainTotal(state.inventory, id) >= n)) {
    events.push({ type: 'toast', key: 'toast.need' });
    return false;
  }
  for (const [id, n] of Object.entries(paid)) takePlain(state.inventory, id, n);
  if (labor > 0) state.labor.points = Math.max(0, state.labor.points - labor);
  const job: CraftJob = { recipeId: r.id, qty, progress: 0, duration: recipeTime(r) * qty, paid };
  if (labor > 0) job.labor = labor;
  state.craftQueue.push(job);
  events.push({ type: 'toast', key: 'toast.craft_queued' });
  return true;
}

/** Units of a job already finished (only the running head makes progress). */
export function jobDone(job: CraftJob): number {
  if (!(job.qty > 1) || !(job.duration > 0)) return 0;
  const unit = job.duration / job.qty;
  return Math.max(0, Math.min(job.qty - 1, Math.floor((job.progress + 1e-6) / unit)));
}

/**
 * Cancel a job: give back exactly what was reserved for the units not made yet. Finished units of the running batch are
 * kept: the job is trimmed to them and the core completes it on the next tick (same output path, toast and grade rolls).
 */
export function craftCancel(state: GameState, index: unknown, events: GameEvent[]): boolean {
  const i = Math.floor(Number(index));
  const job = state.craftQueue[i] as CraftJob | undefined;
  if (!job) return false;
  const r = RECIPES.find((x) => x.id === job.recipeId);
  const done = jobDone(job);
  const left = job.qty - done;
  // a job saved before IQ1 has no reservation record: refund what the recipe costs (the old behaviour), never labor
  const paid = job.paid ?? (r ? batchCost(r, job.qty).paid : {});
  const kept: Record<string, number> = {};
  for (const [id, n] of Object.entries(paid)) {
    const back = Math.floor((n * left) / job.qty);
    if (back > 0) addItem(state.inventory, id as ItemId, back);
    if (n - back > 0) kept[id] = n - back;
  }
  const labor = job.labor ?? 0;
  const laborBack = Math.floor((labor * left) / job.qty);
  if (laborBack > 0) state.labor.points += laborBack;
  if (done > 0) {
    const unit = job.duration / job.qty;
    job.paid = kept;
    if (labor - laborBack > 0) job.labor = labor - laborBack;
    else delete job.labor;
    job.qty = done;
    job.duration = unit * done;
    job.progress = job.duration; // completes on the next tick
  } else state.craftQueue.splice(i, 1);
  events.push({ type: 'toast', key: 'toast.craft_cancelled', args: { n: left } });
  return true;
}

/** Move a job to another place in the queue. */
export function craftMove(state: GameState, index: unknown, to: unknown): boolean {
  const q = state.craftQueue;
  const i = Math.floor(Number(index));
  const j = Math.max(0, Math.min(q.length - 1, Math.floor(Number(to))));
  if (!(i >= 0 && i < q.length) || !Number.isFinite(j) || i === j) return false;
  const [job] = q.splice(i, 1);
  q.splice(j, 0, job!);
  return true;
}

/** Save hook: keep only well-formed jobs of known recipes, with sane numbers. */
export function cleanCraftQueue(raw: unknown): CraftJob[] {
  if (!Array.isArray(raw)) return [];
  const out: CraftJob[] = [];
  for (const j of raw) {
    if (!j || typeof j !== 'object') continue;
    const o = j as Record<string, unknown>;
    const r = RECIPES.find((x) => x.id === o.recipeId);
    const qty = Math.floor(Number(o.qty));
    if (!r || !(qty >= 1) || qty > 1000) continue;
    const duration = Number(o.duration) > 0 ? Number(o.duration) : recipeTime(r) * qty;
    const progress = Math.max(0, Math.min(duration, Number(o.progress) || 0));
    const job: CraftJob = { recipeId: r.id, qty, progress, duration };
    if (o.paid && typeof o.paid === 'object' && !Array.isArray(o.paid)) {
      const paid: Record<string, number> = {};
      for (const [id, n] of Object.entries(o.paid as Record<string, unknown>)) {
        const v = Math.floor(Number(n));
        if (v > 0) paid[id] = v;
      }
      job.paid = paid;
    }
    const labor = Math.floor(Number(o.labor));
    if (labor > 0) job.labor = labor;
    out.push(job);
    if (out.length >= CRAFT_QUEUE_BASE + 3 * CRAFT_QUEUE_PER_TIER) break;
  }
  return out;
}
