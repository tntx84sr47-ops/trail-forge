/**
 * ITEMS I5b — authored sidegrades (queue I5: "speed vs durability vs stamina for the first 4 items only; no random affixes").
 *
 * A crafted axe, pick, trail boots or ranger bag can be refitted at a workbench into one of its authored variants
 * (data/items.json `sidegrades`): swift (faster / roomier, wears out sooner), sturdy (lasts longer, a little slower) or
 * steady (less stamina while gathering / sprinting). The row keeps its id, uid, grade and maker; only `sg` changes, so there
 * is no new loot, no new art and no new value: a variant sells for the same as the plain item. A refit costs scrap and the
 * repair material (wood for tools, hide for leather gear) — a sink, never a source. Refitting back to plain costs the same.
 *
 * Condition keeps its share of max (never repaired for free, rounded down), so refit ping-pong can not mint durability.
 * Worn gear is taken off first (like selling). Player choice only: nothing refits by itself.
 */
import economyJson from '../data/economy.json';
import type { ItemId } from './data.ts';
import type { GameEvent, GameState, InvStack } from './types.ts';
import { plainTotal, takePlain } from './inventory.ts';
import { claimTx, txSeen } from './market.ts';
import { bestWorkbench, itemMax, repairMaterial, toolInstance } from './repair.ts';
import { sgOf, sgSpec, sidegradesOf, type Grade, type Sidegrade, type SidegradeSpec } from './quality.ts';

const C = (economyJson as { refit?: { scrap?: number; mat?: number } }).refit ?? {};
export const REFIT_SCRAP = C.scrap ?? 3;
export const REFIT_MAT = C.mat ?? 2;

/** `sg: null` refits back to the plain item. */
export type RefitCommand = { type: 'itemRefit'; uid: string; sg: Sidegrade | null; txId?: string };

export interface RefitQuote {
  ok: boolean;
  reason?: 'none' | 'same' | 'bench' | 'need';
  item: string;
  from?: Sidegrade;
  to?: Sidegrade;
  cost: Record<string, number>;
  /** Condition and max after the refit. */
  dur: number;
  max: number;
  spec: SidegradeSpec;
}

/** Can this row be refitted at all (a crafted instance of an item with authored sidegrades)? */
export const canRefit = (row: InvStack | undefined): row is InvStack =>
  !!row && row.uid !== undefined && row.dur !== undefined && sidegradesOf(row.id).length > 0;

export function refitCost(id: string): Record<string, number> {
  const mat = repairMaterial(id);
  return { scrap: REFIT_SCRAP, [mat]: REFIT_MAT };
}

/** Exact outcome of a refit before confirming: new condition / max, cost, and why not. */
export function refitQuote(state: GameState, uid: string, sg: Sidegrade | null): RefitQuote | null {
  const row = state.inventory.find((r) => r.uid === uid);
  if (!canRefit(row)) return null;
  const g = Math.max(0, Math.min(4, Math.floor(row.g ?? 0))) as Grade;
  const from = sgOf(row.id, row.sg);
  const to = sg === null ? undefined : sgOf(row.id, sg);
  const cost = refitCost(row.id);
  const max0 = itemMax(row.id, g, from);
  const max = itemMax(row.id, g, to);
  const d0 = Math.max(0, Math.min(max0, Number.isFinite(row.dur) ? row.dur! : max0));
  const dur = d0 <= 0 ? 0 : Math.max(1, Math.floor((d0 / max0) * max + 1e-9));
  const base = { item: row.id, from, to, cost, dur, max, spec: sgSpec(row.id, to) };
  if (sg !== null && !to) return { ok: false, reason: 'none', ...base };
  if (from === to) return { ok: false, reason: 'same', ...base };
  if (!bestWorkbench(state)) return { ok: false, reason: 'bench', ...base };
  if (!Object.entries(cost).every(([id, n]) => plainTotal(state.inventory, id) >= n)) return { ok: false, reason: 'need', ...base };
  return { ok: true, ...base };
}

/** Atomic, idempotent refit. Same txId twice = one refit. Nothing is taken unless everything is there. */
export function itemRefit(state: GameState, cmd: RefitCommand, events: GameEvent[]): boolean {
  if (txSeen(state, cmd.txId)) return false;
  const q = refitQuote(state, String(cmd.uid), cmd.sg ?? null);
  if (!q || !q.ok) {
    const key = q?.reason === 'bench' ? 'toast.refit_bench' : q?.reason === 'same' ? 'toast.refit_same' : 'toast.need';
    events.push({ type: 'toast', key });
    return false;
  }
  if (!claimTx(state, cmd.txId)) return false;
  for (const [id, n] of Object.entries(q.cost)) takePlain(state.inventory, id as ItemId, n);
  const row = state.inventory.find((r) => r.uid === cmd.uid)!;
  if (q.to) row.sg = q.to;
  else delete row.sg;
  row.dur = q.dur;
  events.push({ type: 'toast', key: `toast.refit_${q.to ?? 'plain'}`, args: { item: row.id } });
  return true;
}

/**
 * Stamina factor of the variant in use: the held crafted tool while gathering, the worn boots while sprinting. 1 when there is
 * none, or the piece is broken (a broken item gives no bonus).
 */
export function sgStamina(state: GameState, what: string | null | undefined): number {
  if (!what) return 1;
  if (what === 'sprint') {
    const q = state.equipQ?.feet;
    const id = state.equipment?.feet;
    return id && q && q.dur > 0 ? sgSpec(id, q.sg).stamina : 1;
  }
  const t = toolInstance(state, what);
  return t && (t.dur ?? 1) > 0 ? sgSpec(t.id, t.sg).stamina : 1;
}

/** Effect factor of a worn piece (boots mobility, bag carry). */
export const sgEffect = (id: string | undefined, sg: unknown): number => (id ? sgSpec(id, sg).effect : 1);
