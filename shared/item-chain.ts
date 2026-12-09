/**
 * LEAD G-2 (docs/design/GUILD-ECONOMY-1.md §4.4, owner 2026-12-08 "professions and shops like The Guild"): the CHAIN VIEWER.
 * "What makes this, and what is it for": raw → intermediate → final → use, read straight from data/recipes.json and
 * data/production.json. A read model only: nothing is spent, no rule changes, no save change, no new imports into hot files.
 *
 *  - `makes`   the tree that produces the item (first shown recipe per input, depth ≤ 3, no loops), each node carrying how
 *              many the bag holds so the card can show "have 2 / need 3".
 *  - `usedIn`  recipes that take the item as an input (shown in this mode, max USED_MAX, the cheapest outputs first).
 *  - `shops`   village workshops (production.json) whose recipe makes the item, with the regions that have them.
 *  - `eat`     the item is food / drink / a heal (it has a `use`).
 *  - `price`   the catalogue price, for "usually N coins".
 */
import productionJson from '../data/production.json';
import { ITEMS, RECIPES, type Recipe } from './data.ts';
import { plainTotal } from './inventory.ts';
import { recipeOutputId, recipeShown, recipeSingle } from './craft.ts';
import { itemPrice } from './economy.ts';
import type { GameState } from './types.ts';

export const CHAIN_DEPTH = 3;
export const USED_MAX = 6;

export interface MakeNode {
  id: string;
  /** units needed for one batch of the parent (the root: units one batch of its recipe makes) */
  qty: number;
  have: number;
  recipeId?: string;
  station?: string;
  inputs: MakeNode[];
}
export interface UsedIn {
  recipeId: string;
  output: string;
  /** units of the item one batch takes */
  qty: number;
}
export interface ShopRef {
  site: string;
  /** region ids that have it; empty = every village */
  where: string[];
}
export interface ItemChain {
  item: string;
  makes: MakeNode | null;
  usedIn: UsedIn[];
  shops: ShopRef[];
  eat: boolean;
  price: number;
}

type Site = { recipe?: string; recipes?: string[]; where?: string[] };
const SITES = (productionJson as unknown as { sites: Record<string, Site> }).sites;

/** The recipe a normal craft menu would use to make `id` (shown here, not a one-off placed object). */
function producer(state: GameState, id: string): Recipe | undefined {
  return RECIPES.find((r) => r.output === id && !r.meta?.place && !r.meta?.farm && !recipeSingle(r) && recipeShown(state, r) && (r.qty ?? 1) > 0);
}

function build(state: GameState, id: string, qty: number, depth: number, path: Set<string>): MakeNode {
  const node: MakeNode = { id, qty, have: plainTotal(state.inventory, id), inputs: [] };
  const r = depth < CHAIN_DEPTH ? producer(state, id) : undefined;
  if (!r || path.has(r.id)) return node;
  node.recipeId = r.id;
  node.station = r.meta?.station && r.meta.station !== 'none' ? r.meta.station : undefined;
  path.add(r.id);
  for (const [cid, per] of Object.entries(r.cost)) {
    if ((per ?? 0) > 0) node.inputs.push(build(state, cid, per ?? 0, depth + 1, path));
  }
  path.delete(r.id);
  return node;
}

/** The chain card for one item id. Pure; safe to call every render. */
export function itemChain(state: GameState, id: string): ItemChain {
  const def = (ITEMS as Record<string, { use?: unknown } | undefined>)[id];
  const root = build(state, id, producer(state, id)?.qty ?? 1, 0, new Set());
  const usedIn: UsedIn[] = [];
  const seen = new Set<string>();
  for (const r of RECIPES) {
    const per = (r.cost as Record<string, number | undefined>)[id];
    if (!per || per <= 0 || !recipeShown(state, r)) continue;
    const out = recipeOutputId(r);
    if (seen.has(out)) continue;
    seen.add(out);
    usedIn.push({ recipeId: r.id, output: out, qty: per });
  }
  usedIn.sort((a, b) => itemPrice(a.output) - itemPrice(b.output) || a.output.localeCompare(b.output));
  const shops: ShopRef[] = [];
  for (const [site, s] of Object.entries(SITES)) {
    const ids = [s.recipe, ...(s.recipes ?? [])].filter((x): x is string => !!x);
    if (ids.some((rid) => RECIPES.find((r) => r.id === rid)?.output === id)) shops.push({ site, where: s.where ?? [] });
  }
  return {
    item: id,
    makes: root.recipeId ? root : null,
    usedIn: usedIn.slice(0, USED_MAX),
    shops,
    eat: !!def?.use,
    price: itemPrice(id),
  };
}

/** Flatten the makes-tree into indented rows (what the card prints): depth, node. */
export function chainRows(c: ItemChain): { depth: number; node: MakeNode }[] {
  const rows: { depth: number; node: MakeNode }[] = [];
  const walk = (n: MakeNode, d: number) => {
    for (const i of n.inputs) {
      rows.push({ depth: d, node: i });
      walk(i, d + 1);
    }
  };
  if (c.makes) walk(c.makes, 0);
  return rows;
}
