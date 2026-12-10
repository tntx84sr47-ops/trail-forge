/**
 * ITEMS I6 — recipe graph audit. Pure: reads data/recipes.json, data/items.json, data/gear.json, data/plants.json and the
 * region resource mix in shared/world2-spawn.ts (read as text: that file belongs to the WORLD lane and does not export it).
 *
 * What it answers (tests/items-recipe-graph.test.ts asserts every list is empty; scripts/items-graph.mjs writes
 * docs/ITEMS-GRAPH.md from `renderGraphMd`):
 *  - reachability: starting from the starter bag and the raw sources, which recipes can ever be crafted (stations must be
 *    built first, `unlock` must be met by a standing build, as shared/craft.ts `unlockFromBuilds` does in the game);
 *  - unobtainable: ingredients nobody can get;
 *  - dead ends: crafted items that nothing consumes and that have no use of their own;
 *  - cycles in the ingredient graph;
 *  - gate consistency: a recipe gated by `unlock: <station>` must not need an ingredient that only a higher station makes;
 *  - regions: every raw resource can be found in at least one region.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import recipesJson from '../data/recipes.json';
import itemsJson from '../data/items.json';
import gearJson from '../data/gear.json';
import plantsJson from '../data/plants.json';
import balanceJson from '../data/balance.json';

type Recipe = { id: string; output: string; qty: number; cost: Record<string, number>; meta?: Record<string, unknown> };
const RECIPES = recipesJson as unknown as Recipe[];
const ITEMS = (itemsJson as unknown as { items: Record<string, Record<string, unknown>> }).items;
const GEAR = gearJson as unknown as Record<string, unknown>;
const NODES = (plantsJson as unknown as { resources: Record<string, { drop: { id: string }; tool?: string }> }).resources;

/** The bag a new hero starts with (shared/create-game.ts, initial inventory). */
export const STARTER: Record<string, number> = { wood: 24, stone: 12, fiber: 16, hide: 2, scrap: 4, hammer: 1 };

/**
 * Raw sources outside recipes. Every entry points at the code that hands the item out; gathering works with bare hands
 * (a tool only speeds it up), so no source needs a crafted tool.
 */
export const RAW_SOURCES: Record<string, string[]> = (() => {
  const out: Record<string, string[]> = {};
  const add = (id: string, s: string) => (out[id] ??= []).push(s);
  for (const [node, d] of Object.entries(NODES)) add(d.drop.id, `node:${node}`);
  add('bone', 'node:carcass'); // create-game: carcass every 2nd unit
  add('hide', 'node:carcass'); // create-game: carcass every 3rd unit
  add('meat', 'capture'); // create-game: captured animal → meat + hide
  add('hide', 'capture');
  add('vegetables', 'farm'); // I9 crops.ts cropHarvest (graded)
  for (const id of ['scrap', 'fiber', 'hide', 'meat', 'wood']) add(id, 'native'); // create-game lootNative / calm gifts
  for (const id of ['wood', 'stone', 'fiber', 'meat', 'hide', 'hammer', 'scrap']) add(id, 'village counter'); // market STOCK_ITEM
  return out;
})();

/** Station ladder. A build counts as a station of its own id or a prefix (workbench_2 is also a workbench). */
export const STATION_RANK: Record<string, number> = { none: 0, start: 0, campfire: 0, workbench: 1, furnace: 2, workbench_2: 3 };
const meets = (build: string, need: string) => need === 'none' || need === 'start' || build === need || build.startsWith(`${need}_`);
const station = (r: Recipe) => String(r.meta?.station ?? 'none');
const unlock = (r: Recipe) => String(r.meta?.unlock ?? 'start');
const place = (r: Recipe) => (r.meta?.place ? String(r.meta.place) : null);
const crafts = (r: Recipe) => r.qty > 0;
const rank = (k: string) => STATION_RANK[k] ?? 0;

export type Reach = { items: Set<string>; builds: Set<string>; recipes: string[]; order: Map<string, number> };

/** Fixed point: what can ever be had, built and crafted. `order` is the round a recipe first becomes craftable. */
export function reach(): Reach {
  const items = new Set([...Object.keys(STARTER), ...Object.keys(RAW_SOURCES)]);
  const builds = new Set<string>();
  const order = new Map<string, number>();
  for (let round = 0; ; round++) {
    let grew = false;
    for (const r of RECIPES) {
      if (order.has(r.id)) continue;
      const ok =
        (station(r) === 'none' || [...builds].some((b) => meets(b, station(r)))) &&
        (unlock(r) === 'start' || [...builds].some((b) => meets(b, unlock(r)))) &&
        Object.keys(r.cost).every((id) => items.has(id));
      if (!ok) continue;
      order.set(r.id, round);
      if (crafts(r)) items.add(r.output);
      if (place(r)) builds.add(place(r)!);
      grew = true;
    }
    if (!grew) break;
  }
  return { items, builds, recipes: [...order.keys()], order };
}

/** Items some code consumes outside recipes (tests check each id really appears in shared/). */
export const CODE_SINKS: Record<string, string> = {
  seed_fiber: 'farm plots (sow)',
  feed: 'horses (feed)',
  hay: 'horses (feed) and stable supplies (I-H1)',
  trade_pack: 'trade runs (deliver for coins)',
  repair_kit: 'repair',
  arrow: 'the bow quiver in Hardcore (RANGED-1, shared/combat/bow-draw.ts)',
  blunt_arrow: 'the bow quiver in Classic (RANGED-1, shared/combat/bow-draw.ts)',
  crossbow_bolt: 'the crossbow quiver in Hardcore, one per shot (COMBAT K8c, shared/combat/crossbow.ts)',
  horseshoe: "shoeing your horse — horseCare {op:'shoe'} takes 4 (WORLD WQ3 H6c, shared/world/horse-care.ts)",
};

/** Items spent on gather-tool levels (data/balance.json gather.toolUpgradeCost, shared/tool-upgrade.ts): id → levels. */
export const UPGRADE_SINKS: Record<string, number[]> = (() => {
  const out: Record<string, number[]> = {};
  const costs = (balanceJson as unknown as { gather: { toolUpgradeCost: (Record<string, number> | null)[] } }).gather.toolUpgradeCost;
  costs.forEach((c, lv) => { for (const id of Object.keys(c ?? {})) (out[id] ??= []).push(lv + 1); });
  return out;
})();

export function audit() {
  const R = reach();
  const consumed = new Set([...RECIPES.flatMap((r) => Object.keys(r.cost)), ...Object.keys(UPGRADE_SINKS)]);
  const producedBy = new Map<string, Recipe[]>();
  for (const r of RECIPES) if (crafts(r)) producedBy.set(r.output, [...(producedBy.get(r.output) ?? []), r]);

  const unreachable = RECIPES.filter((r) => !R.order.has(r.id)).map((r) => r.id);
  const unobtainable = [...consumed].filter((id) => !R.items.has(id)).sort();
  const unknownItems = [...new Set([...consumed, ...RECIPES.filter(crafts).map((r) => r.output)])].filter((id) => !(id in ITEMS)).sort();
  const hasUse = (id: string) => {
    const d = ITEMS[id] ?? {};
    return !!(d.tool || d.use || d.gear || id in GEAR || d.quality || d.stack === 1 || id in CODE_SINKS);
  };
  const deadEnds = [...producedBy.keys()].filter((id) => !consumed.has(id) && !hasUse(id)).sort();

  // cycles: ingredient → output edges, Tarjan SCC
  const adj = new Map<string, Set<string>>();
  for (const r of RECIPES.filter(crafts)) for (const id of Object.keys(r.cost)) (adj.get(id) ?? adj.set(id, new Set()).get(id)!).add(r.output);
  const cycles: string[][] = [];
  {
    let idx = 0;
    const st: string[] = [];
    const on = new Set<string>();
    const ix = new Map<string, number>();
    const low = new Map<string, number>();
    const visit = (v: string) => {
      ix.set(v, idx);
      low.set(v, idx++);
      st.push(v);
      on.add(v);
      for (const w of adj.get(v) ?? []) {
        if (!ix.has(w)) {
          visit(w);
          low.set(v, Math.min(low.get(v)!, low.get(w)!));
        } else if (on.has(w)) low.set(v, Math.min(low.get(v)!, ix.get(w)!));
      }
      if (low.get(v) === ix.get(v)) {
        const c: string[] = [];
        let w: string;
        do {
          w = st.pop()!;
          on.delete(w);
          c.push(w);
        } while (w !== v);
        if (c.length > 1 || adj.get(v)?.has(v)) cycles.push(c.sort());
      }
    };
    for (const v of adj.keys()) if (!ix.has(v)) visit(v);
  }

  // tiers: lowest station rank at which an item can first be had
  const tier = new Map<string, number>();
  for (const id of Object.keys(RAW_SOURCES)) tier.set(id, 0);
  for (const id of Object.keys(STARTER)) tier.set(id, 0);
  for (let changed = true; changed; ) {
    changed = false;
    for (const r of RECIPES.filter(crafts)) {
      const ins = Object.keys(r.cost).map((id) => tier.get(id));
      if (ins.some((t) => t === undefined)) continue;
      const t = Math.max(rank(station(r)), rank(unlock(r)), ...(ins as number[]));
      if (t < (tier.get(r.output) ?? Infinity)) {
        tier.set(r.output, t);
        changed = true;
      }
    }
  }
  const recipeTier = (r: Recipe) => Math.max(rank(station(r)), rank(unlock(r)), ...Object.keys(r.cost).map((id) => tier.get(id) ?? 99));
  const gateMismatch = RECIPES.filter((r) => unlock(r) !== 'start')
    .filter((r) => Math.max(rank(station(r)), rank(unlock(r))) < Math.max(...Object.keys(r.cost).map((id) => tier.get(id) ?? 99)))
    .map((r) => `${r.id}: gate ${unlock(r)} but needs ${Object.keys(r.cost).filter((id) => (tier.get(id) ?? 99) > rank(unlock(r))).join(', ')}`);
  const unknownStations = RECIPES.filter((r) => !(station(r) in STATION_RANK) || !(unlock(r) in STATION_RANK)).map((r) => r.id);

  // regions
  const mix = regionMix();
  const regionless = Object.entries(NODES)
    .filter(([node]) => node !== 'carcass' && !Object.values(mix).some((m) => (m[node] ?? 0) > 0))
    .map(([node]) => node);

  return { R, producedBy, unreachable, unobtainable, unknownItems, deadEnds, cycles, gateMismatch, unknownStations, regionless, mix, tier, recipeTier };
}

/** RESOURCE_MIX from shared/world2-spawn.ts (region → node kind → weight). */
export function regionMix(): Record<string, Record<string, number>> {
  const src = readFileSync(resolve(process.cwd(), 'shared/world2-spawn.ts'), 'utf8');
  const m = /const RESOURCE_MIX[^=]*=\s*\{([\s\S]*?)\n\};/.exec(src);
  const out: Record<string, Record<string, number>> = {};
  if (!m) return out;
  for (const line of m[1]!.split('\n')) {
    const r = /^\s*(\w+):\s*\{([^}]*)\}/.exec(line);
    if (!r) continue;
    out[r[1]!] = Object.fromEntries([...r[2]!.matchAll(/(\w+):\s*([\d.]+)/g)].map((x) => [x[1]!, Number(x[2])]));
  }
  return out;
}

const TIER_NAME = ['start', 'workbench', 'furnace', 'workbench 2'];

/** docs/ITEMS-GRAPH.md: item → sources → recipes. Deterministic (no dates). */
export function renderGraphMd(): string {
  const a = audit();
  const L: string[] = [];
  L.push('# Items graph (ITEMS I6)', '');
  L.push('Generated by `node scripts/items-graph.mjs` from data/recipes.json, data/items.json, data/plants.json and the region mix in');
  L.push('shared/world2-spawn.ts. `tests/items-recipe-graph.test.ts` fails if this file is out of date or the audit finds a problem.', '');
  L.push('Tier = the lowest station you need on the way to the item (start → workbench → furnace → workbench 2).', '');
  L.push('## Audit', '');
  const line = (k: string, v: string[]) => L.push(`- ${k}: ${v.length ? v.join('; ') : 'none'}`);
  L.push(`- recipes craftable from the starter bag: ${a.R.recipes.length} of ${RECIPES.length}`);
  line('unreachable recipes', a.unreachable);
  line('unobtainable ingredients', a.unobtainable);
  line('dead ends', a.deadEnds);
  line('cycles', a.cycles.map((c) => c.join(' ↔ ')));
  line('gate mismatches', a.gateMismatch);
  line('raw resources found in no region', a.regionless);
  L.push('');
  L.push('## Raw resources and regions', '');
  const regions = Object.keys(a.mix);
  L.push(`| Item | Sources | ${regions.join(' | ')} |`, `|---|---|${regions.map(() => '---').join('|')}|`);
  for (const id of Object.keys(RAW_SOURCES).sort()) {
    const nodes = Object.entries(NODES).filter(([n, d]) => d.drop.id === id && n !== 'carcass').map(([n]) => n);
    const animal = RAW_SOURCES[id]!.some((x) => x === 'capture' || x === 'node:carcass');
    const w = regions.map((rg) => {
      const v = nodes.reduce((s, n) => s + (a.mix[rg]?.[n] ?? 0), 0);
      return nodes.length ? (v > 0 ? String(v) : '—') : animal ? 'animals' : 'village';
    });
    L.push(`| ${id} | ${RAW_SOURCES[id]!.join(', ')} | ${w.join(' | ')} |`);
  }
  L.push('', '## Items', '');
  L.push('| Item | Tier | Made by | Used in |', '|---|---|---|---|');
  const all = [...new Set([...Object.keys(RAW_SOURCES), ...Object.keys(STARTER), ...RECIPES.filter(crafts).map((r) => r.output)])].sort();
  for (const id of all) {
    const by = (a.producedBy.get(id) ?? []).map((r) => `${r.id} (${Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ')} → ${r.qty}; ${station(r)})`);
    if (RAW_SOURCES[id]) by.unshift('raw');
    const used = RECIPES.filter((r) => id in r.cost).map((r) => r.id);
    if (CODE_SINKS[id]) used.push(CODE_SINKS[id]!);
    if (UPGRADE_SINKS[id]) used.push(`tool level ${UPGRADE_SINKS[id]!.join('/')}`);
    const t = a.tier.get(id);
    L.push(`| ${id} | ${t === undefined ? '—' : TIER_NAME[t]} | ${by.join('<br>') || '—'} | ${used.join(', ') || (ITEMS[id]?.tool || ITEMS[id]?.use || id in GEAR ? 'own use' : '—')} |`);
  }
  L.push('', '## Builds', '');
  L.push('| Recipe | Places | Station | Unlock | Cost | Tier |', '|---|---|---|---|---|---|');
  for (const r of RECIPES.filter((x) => !crafts(x))) {
    const what = place(r) ?? (r.meta?.farm ? 'farm plot' : '—');
    L.push(`| ${r.id} | ${what} | ${station(r)} | ${unlock(r)} | ${Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ')} | ${TIER_NAME[a.recipeTier(r)] ?? '?'} |`);
  }
  L.push('');
  return L.join('\n');
}
