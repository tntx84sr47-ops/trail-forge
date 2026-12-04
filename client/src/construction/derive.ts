/**
 * G04 pure helpers: stages from a blueprint, the missing/active maths, the deposit preview and the cancel-refund rule.
 * No DOM, no three. The deposit preview and the refund plan mirror what the server decides; the server answer wins.
 */
import { BLUEPRINTS } from '../../../shared/blueprints.ts';
import { BUILDABLES, type BuildId } from '../../../shared/data.ts';
import { buildCost } from '../../../shared/building.ts';
import en from '../i18n/en.json';
import ru from '../i18n/ru.json';
import type { CnLine, CnPick, CnRefund, CnReserve, CnSite, CnSource, CnStage, Lang, StageId } from './dto.ts';

export const STAGE_ORDER: StageId[] = ['foundation', 'walls', 'fittings'];
const STAGE_OF: Partial<Record<BuildId, StageId>> = { foundation: 'foundation', wall: 'walls', door: 'walls', window: 'walls', gate: 'walls' };
export const stageOfPiece = (id: BuildId): StageId => STAGE_OF[id] ?? 'fittings';

/** The bill of materials of a blueprint split into construction stages, using the real block prices. */
export function stagesFromBlueprint(blueprintId: string, mat: 'wood' | 'stone'): CnStage[] {
  const acc: Record<StageId, { pieces: number; cost: Record<string, number> }> = {
    foundation: { pieces: 0, cost: {} },
    walls: { pieces: 0, cost: {} },
    fittings: { pieces: 0, cost: {} },
  };
  for (const p of BLUEPRINTS[blueprintId] ?? []) {
    const def = BUILDABLES.find((b) => b.id === p.id);
    if (!def) continue;
    const st = acc[stageOfPiece(p.id)];
    st.pieces++;
    const m = p.id === 'campfire' || p.id === 'furnace' ? 'wood' : mat;
    for (const [k, v] of Object.entries(buildCost(def, m))) st.cost[k] = (st.cost[k] ?? 0) + (v ?? 0);
  }
  const out: CnStage[] = [];
  for (const id of STAGE_ORDER) {
    const a = acc[id];
    if (!a.pieces) continue;
    const lines: CnLine[] = Object.keys(a.cost)
      .sort()
      .map((itemId) => ({ itemId, need: a.cost[itemId]!, delivered: 0, reserved: 0 }));
    out.push({ id, pieces: a.pieces, lines });
  }
  return out;
}

export const lineMissing = (l: CnLine): number => Math.max(0, l.need - l.delivered - l.reserved);
export const stageDone = (s: CnStage): boolean => s.lines.every((l) => l.delivered >= l.need);
export const stageCovered = (s: CnStage): boolean => s.lines.every((l) => l.delivered + l.reserved >= l.need);

export type StageState = 'done' | 'active' | 'pending';
export function stageStates(site: CnSite): { stage: CnStage; state: StageState }[] {
  let activeSeen = false;
  return site.stages.map((stage) => {
    if (stageDone(stage)) return { stage, state: 'done' as const };
    if (!activeSeen) {
      activeSeen = true;
      return { stage, state: 'active' as const };
    }
    return { stage, state: 'pending' as const };
  });
}
export const activeStage = (site: CnSite): CnStage | undefined => stageStates(site).find((s) => s.state === 'active')?.stage;

export function siteProgress(site: CnSite): { done: number; reserved: number; need: number } {
  let done = 0;
  let reserved = 0;
  let need = 0;
  for (const s of site.stages)
    for (const l of s.lines) {
      need += l.need;
      done += Math.min(l.need, l.delivered);
      reserved += Math.min(l.need - Math.min(l.need, l.delivered), l.reserved);
    }
  return { done, reserved, need };
}

export function stageProgress(s: CnStage): { done: number; reserved: number; need: number } {
  let done = 0;
  let reserved = 0;
  let need = 0;
  for (const l of s.lines) {
    need += l.need;
    done += Math.min(l.need, l.delivered);
    reserved += Math.min(l.need - Math.min(l.need, l.delivered), l.reserved);
  }
  return { done, reserved, need };
}

export interface DepositPlan {
  picks: CnPick[];
  /** Units per item that this plan adds. */
  covers: Record<string, number>;
  /** Units per item still missing after this plan. */
  short: Record<string, number>;
  /** Sources that were switched on but cannot be used, with the reason. */
  skipped: { sourceId: string; why: string }[];
}

/** Nearest authorized source first; only the active stage; never more than the line misses. */
export function planDeposit(site: CnSite, sources: CnSource[], use: ReadonlySet<string>, reachM: number): DepositPlan {
  const plan: DepositPlan = { picks: [], covers: {}, short: {}, skipped: [] };
  const stage = site.status === 'building' ? activeStage(site) : undefined;
  if (!stage) return plan;
  if (site.role === 'visitor') return plan;
  const usable = sources
    .filter((s) => use.has(s.id))
    .sort((a, b) => a.distM - b.distM || a.id.localeCompare(b.id));
  for (const s of usable) if (!s.authorized) plan.skipped.push({ sourceId: s.id, why: s.why ?? 'locked' });
    else if (s.distM > reachM) plan.skipped.push({ sourceId: s.id, why: 'far' });
  const ok = usable.filter((s) => s.authorized && s.distM <= reachM);
  for (const line of stage.lines) {
    let left = lineMissing(line);
    for (const s of ok) {
      if (left <= 0) break;
      const take = Math.min(left, Math.max(0, Math.floor(s.stock[line.itemId] ?? 0)));
      if (take <= 0) continue;
      plan.picks.push({ sourceId: s.id, itemId: line.itemId, qty: take });
      plan.covers[line.itemId] = (plan.covers[line.itemId] ?? 0) + take;
      left -= take;
    }
    if (left > 0) plan.short[line.itemId] = left;
  }
  return plan;
}

export interface CancelPlan {
  refunds: CnRefund[];
  held: CnRefund[];
}
/** Reserves go back to their own source only when the canceller may use that source; the rest stays held. Delivered units never return. */
export function cancelPlan(reserves: readonly CnReserve[], authorized: ReadonlySet<string>): CancelPlan {
  const merge = (list: CnRefund[], r: CnReserve): void => {
    const f = list.find((x) => x.sourceId === r.sourceId && x.itemId === r.itemId);
    if (f) f.qty += r.qty;
    else list.push({ sourceId: r.sourceId, itemId: r.itemId, qty: r.qty });
  };
  const out: CancelPlan = { refunds: [], held: [] };
  for (const r of reserves) if (r.qty > 0) merge(authorized.has(r.sourceId) ? out.refunds : out.held, r);
  return out;
}

export const itemName = (id: string, lang: Lang): string => {
  const d = (lang === 'ru' ? ru : en) as Record<string, string>;
  return d[`item.${id}`] ?? d[`cart.item.${id}`] ?? id;
};

export const fmtN = (n: number, lang: Lang): string => Math.round(n).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');
