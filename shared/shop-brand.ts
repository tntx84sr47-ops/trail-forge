/**
 * LEAD G-9b — FAMILY BRAND (docs/design/GUILD-ECONOMY-1.md). The family has ONE trade name and ONE colour that every member's
 * shop wears next to its own name ("🟧 Дом Бедоевых · Яблоки Сони"), and ONE family ledger that adds up all the members' shops.
 * Cosmetic and bookkeeping only: it changes no price, no walk-in and no coin (nothing to balance, nothing to exploit).
 *
 *  - shopBrand {name, color}: any member who owns at least one shop (a child included) sets the name and the colour. Last write
 *    wins and the change log says who. An empty name clears the brand.
 *  - familyLedger(state): the sum of shopLedger over every member that owns a shop, plus a per-member line. Read-only.
 * Stored in `market.brand` (kept by ensureMarket on a rebuild, so old saves and family worlds are never touched).
 */
import type { GameEvent, GameState } from './types.ts';
import { logChange } from './rights.ts';
import { shopLedger, shopsOf } from './shops.ts';
import { gradsOf } from './shop-work.ts';

export const BRAND_NAME_MAX = 20;
/** Eight colours a child can tell apart at a glance (index is what is saved, so the palette can be re-tuned later). */
export const BRAND_COLORS: readonly string[] = ['#d9534f', '#f0ad4e', '#e8d44d', '#5cb85c', '#3fb6a8', '#4f8ad9', '#8e6bd1', '#d96fa8'];
export const BRAND_ICONS: readonly string[] = ['🟥', '🟧', '🟨', '🟩', '🟦', '🟦', '🟪', '🟪'];

export interface Brand {
  name: string;
  /** Index into BRAND_COLORS. */
  color: number;
  /** Member who set it last. */
  by: string;
}
export type BrandResult = 'ok' | 'bad' | 'need';
interface Env {
  events: GameEvent[];
}

const clean = (s: unknown): string => (typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, BRAND_NAME_MAX) : '');

export function brandOf(state: GameState): Brand | null {
  const b = (state as { market?: { brand?: Partial<Brand> } }).market?.brand;
  if (!b || typeof b.name !== 'string' || !b.name) return null;
  const color = Number.isInteger(b.color) && (b.color as number) >= 0 && (b.color as number) < BRAND_COLORS.length ? (b.color as number) : 0;
  return { name: b.name, color, by: typeof b.by === 'string' ? b.by : '' };
}
/** "🟧 Name" for the family's shops, '' when the family has no brand. */
export const brandTag = (state: GameState): string => {
  const b = brandOf(state);
  return b ? `${BRAND_ICONS[b.color]} ${b.name}` : '';
};

export function shopBrand(state: GameState, env: Env, cmd: { type: 'shopBrand'; name: string; color: number }): BrandResult {
  const m = (state as { market?: { brand?: Brand } }).market;
  if (!m) return 'bad';
  if (!Number.isInteger(cmd.color) || cmd.color < 0 || cmd.color >= BRAND_COLORS.length) return 'bad';
  if (typeof cmd.name !== 'string') return 'bad';
  const pid = state.activeId;
  if (shopsOf(state, pid).length === 0) return 'need';
  const name = clean(cmd.name);
  if (!name) {
    if (!m.brand) return 'bad';
    delete m.brand;
    logChange(state, pid, 'brand', 'family', '');
    env.events.push({ type: 'toast', key: 'toast.brand_clear', pid });
    return 'ok';
  }
  m.brand = { name, color: cmd.color, by: pid };
  logChange(state, pid, 'brand', 'family', name);
  env.events.push({ type: 'toast', key: 'toast.brand_set', args: { name }, pid });
  return 'ok';
}

/** The whole family's shops in one book: totals as in shopLedger, plus one line per member (who earns what). */
export function familyLedger(state: GameState) {
  const owners = [...new Set((state.builds as { owner?: string; shop?: unknown }[]).filter((b) => b.shop && b.owner).map((b) => b.owner as string))].sort();
  const sum = { npc: 0, npcN: 0, fam: 0, famN: 0, cut: 0, up: 0, till: 0, sold: 0, earlier: 0, shopsN: 0 };
  const upMat: Record<string, number> = {};
  const items: Record<string, number> = {};
  const members = owners.map((pid) => {
    const d = shopLedger(state, pid);
    for (const k of ['npc', 'npcN', 'fam', 'famN', 'cut', 'up', 'till', 'sold', 'earlier'] as const) sum[k] += d[k];
    sum.shopsN += d.shops.length;
    for (const [k, v] of Object.entries(d.upMat)) upMat[k] = (upMat[k] ?? 0) + v;
    // shopLedger keeps only the top 3 per owner, so read each shop's own counters for the family-wide ranking
    for (const b of shopsOf(state, pid)) for (const [k, v] of Object.entries(b.shop!.book?.items ?? {})) items[k] = (items[k] ?? 0) + v;
    return { pid, shops: d.shops.length, income: d.income, net: d.net, till: d.till };
  });
  const top = Object.entries(items)
    .sort((a, c) => c[1] - a[1] || (a[0] < c[0] ? -1 : 1))
    .slice(0, 3)
    .map(([item, n]) => ({ item, n }));
  return { brand: brandOf(state), grads: gradsOf(state), members, ...sum, upMat, top, income: sum.npc + sum.fam, net: sum.npc + sum.fam - sum.up };
}
