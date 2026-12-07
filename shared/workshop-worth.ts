/**
 * ITEMS IP4 — two read-only helpers for the Workshops quote (no money paths):
 *  - workshopWorth: what the inputs and the output are worth at the nearest exchange hub, from the same reference price the
 *    exchange's caravans trade at (orderbook caravanRefRaw: unrounded, so 10 units do not carry 10 roundings). Only when every input AND the output are exchange goods with a
 *    price; otherwise null (the UI hides the line rather than guess).
 *  - chainHints: for an input the player lacks, which workshops make it and in which villages ('flour — Mill: Meadow').
 */
import type { GameState } from './types.ts';
import { MARKET_PAD, villageMarket } from './market.ts';
import { compassCard, type CompassCard } from './pack-dest-guide.ts';
import { BOOK_ITEMS, caravanRefRaw, exchangeHubs } from './orderbook.ts';
import { RECIPES } from './data.ts';
import { siteInfo, siteRecipes, sitesOf, SITE_KINDS } from './production.ts';

export interface Worth {
  hub: string;
  inputs: number;
  wage: number;
  output: number;
  /** output − inputs − wage (coins, rounded). */
  net: number;
}

/** The exchange hub nearest to the workshop's village (the village itself when it is a hub). */
export function hubFor(state: GameState, v: string): string | null {
  const hubs = exchangeHubs(state);
  if (hubs.includes(v)) return v;
  const c = state.villages.find((x) => x.id === v)?.center;
  if (!c) return hubs[0] ?? null;
  let best: string | null = null;
  let bd = Infinity;
  for (const h of hubs) {
    const hc = state.villages.find((x) => x.id === h)?.center;
    if (!hc) continue;
    const d = Math.hypot(hc.x - c.x, hc.z - c.z);
    if (d < bd) (bd = d), (best = h);
  }
  return best;
}

/** I-D1: `at` picks another exchange hub (sell where it is dearest); anything that is not a hub falls back to the nearest. */
export function workshopWorth(state: GameState, site: string, units: number, wage: number, at?: string, recipe?: string): Worth | null {
  const si = siteInfo(state, site);
  const rid = si ? (recipe && siteRecipes(si.spec).includes(recipe) ? recipe : si.spec.recipe) : undefined;
  const rec = rid ? RECIPES.find((r) => r.id === rid) : undefined;
  if (!si || !rec || !(units > 0)) return null;
  const hub = at && exchangeHubs(state).includes(at) ? at : hubFor(state, si.v);
  if (!hub) return null;
  const price = (item: string): number | null => (BOOK_ITEMS.includes(item) ? caravanRefRaw(state, hub, item) : null);
  let inputs = 0;
  for (const [k, n] of Object.entries(rec.cost)) {
    const p = price(k);
    if (p === null) return null;
    inputs += p * (n ?? 0) * units;
  }
  const po = price(rec.output);
  if (po === null) return null;
  const output = po * rec.qty * units;
  return { hub, inputs: Math.round(inputs), wage, output: Math.round(output), net: Math.round(output - inputs - wage) };
}

export interface ChainHint {
  item: string;
  /** Workshop kinds that make it, each with the villages that have one. */
  from: Array<{ kind: string; villages: string[] }>;
}

/** For each input the quote lacks: the workshops (anywhere in this world) whose recipe outputs it. */
export function chainHints(state: GameState, inputs: Record<string, number>, have: Record<string, number>): ChainHint[] {
  const out: ChainHint[] = [];
  const sites = sitesOf(state);
  for (const [item, need] of Object.entries(inputs)) {
    if ((have[item] ?? 0) >= need) continue;
    const from: ChainHint['from'] = [];
    for (const [kind, spec] of Object.entries(SITE_KINDS)) {
      if (!siteRecipes(spec).some((id) => RECIPES.find((r) => r.id === id)?.output === item)) continue;
      const villages = sites.filter((s) => s.startsWith(`${kind}:`)).map((s) => s.split(':')[1]!);
      if (villages.length) from.push({ kind, villages });
    }
    out.push({ item, from });
  }
  return out;
}

export interface Guide {
  v: string;
  dist: number;
  card: CompassCard;
  arrived: boolean;
}

/** I-D2: compass card + distance from the player to a village (the chain-hint guide chip); arrived inside the market pad. */
export function guideTo(state: GameState, v: string): Guide | null {
  const m = villageMarket(state, v);
  const p = state.player?.position;
  if (!m || !p) return null;
  const dx = m.center.x - p.x;
  const dz = m.center.z - p.z;
  const dist = Math.hypot(dx, dz);
  return { v, dist: Math.round(dist), card: compassCard(dx, dz), arrived: dist <= m.radius + MARKET_PAD };
}
