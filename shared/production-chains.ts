/**
 * ITEMS I-G4 — chain view: which of my workshop jobs feeds which, inside one village (charcoal kiln → smelter → forge,
 * mill → bakery). The links come from the data (a workshop's output is an input of the next workshop's recipe), so a new
 * workshop in data/production.json joins a chain by itself. A chain is listed when I take part in it (a job or a box of
 * mine at one of its workshops) or stand in its village (I-G5: to start it in one tap). Read model over the production board; moves nothing.
 */
import { RECIPES } from './data.ts';
import { jobQuote, siteRecipes, SITE_KINDS, type Prod } from './production.ts';
import { plainTotal } from './inventory.ts';
import type { GameState } from './types.ts';
import { villageBoxTotal } from './production-chain.ts';
import type { BoardJob, BoardSite } from './production-board.ts';
import { CHAIN_FEED, feedUnits } from './village-feed.ts';

export interface ChainStep {
  site: string;
  kind: string;
  /** The recipe this step runs in the chain (my job's recipe if I have one there). */
  recipe: string;
  output: string;
  /** My job at this workshop that matters for the chain (a box-fed / repeating one first), or null. */
  job: Pick<BoardJob, 'id' | 'state' | 'why' | 'rep' | 'until' | 'done' | 'units' | 'src'> | null;
  near: boolean;
}
export interface ChainLink {
  /** What goes from step i to step i + 1. */
  item: string;
  /** In my boxes in this village now. */
  have: number;
  /** What the next step eats per batch (my job's batch, or one unit when I have no job there). */
  need: number;
  /** The next step waits for it (a standing order with no inputs in my boxes). */
  short: boolean;
}
export interface VillageChain {
  v: string;
  steps: ChainStep[];
  /** links[i] joins steps[i] → steps[i + 1]. */
  links: ChainLink[];
  /** Index of the step to start or restart to unblock the chain (the feeder of the first short link), or null. */
  fix: number | null;
  /** I take part (a job or a box of mine along it); chains of the village I stand in are listed anyway (to start one). */
  mine: boolean;
}

const recipeOf = (id: string) => RECIPES.find((r) => r.id === id);

/** item → kinds whose recipes make it (static data: built once, never sim state). */
let MAKES: Map<string, string[]> | null = null;
function graph() {
  if (MAKES) return MAKES;
  const makes = new Map<string, string[]>();
  for (const [kind, spec] of Object.entries(SITE_KINDS))
    for (const rid of siteRecipes(spec)) {
      const out = recipeOf(rid)?.output;
      if (out) makes.set(out, [...(makes.get(out) ?? []), kind]);
    }
  return (MAKES = makes);
}

/** Longest feeder path into `recipe` among the kinds present in the village (no cycles: each kind once). */
function feeders(recipe: string, here: Set<string>, makes: Map<string, string[]>, seen: Set<string>): Array<{ kind: string; item: string; recipe: string }> {
  let best: Array<{ kind: string; item: string; recipe: string }> = [];
  for (const item of Object.keys(recipeOf(recipe)?.cost ?? {}))
    for (const k of makes.get(item) ?? []) {
      if (!here.has(k) || seen.has(k)) continue;
      const rid = siteRecipes(SITE_KINDS[k]!).find((r) => recipeOf(r)?.output === item)!;
      const path = [...feeders(rid, here, makes, new Set([...seen, k])), { kind: k, item, recipe: rid }];
      if (path.length > best.length) best = path;
    }
  return best;
}

const pickJob = (s: BoardSite | undefined, recipe?: string): BoardJob | null => {
  const js = (s?.mine ?? []).filter((j) => !recipe || j.recipe === recipe);
  return js.find((j) => j.src === 'box' || j.rep) ?? js[0] ?? null;
};

/** My chains per village: every workshop whose recipe eats another workshop's output in the same village. */
export function villageChains(p: Prod | undefined, pid: string, sites: BoardSite[]): VillageChain[] {
  const makes = graph();
  const byV = new Map<string, BoardSite[]>();
  for (const s of sites) byV.set(s.v, [...(byV.get(s.v) ?? []), s]);
  const out: VillageChain[] = [];
  for (const [v, vs] of byV) {
    const here = new Set(vs.map((s) => s.kind));
    const at = (k: string) => vs.find((s) => s.kind === k);
    const used = new Set<string>();
    // ends of chains: kinds whose output feeds nobody here, longest chain first
    const cands = vs
      .map((s) => {
        const job = pickJob(s);
        const recipe = job?.recipe ?? s.recipes.find((r) => feeders(r.recipe, here, makes, new Set([s.kind])).length)?.recipe ?? siteRecipes(SITE_KINDS[s.kind]!)[0]!;
        return { s, recipe, path: feeders(recipe, here, makes, new Set([s.kind])) };
      })
      .filter((c) => c.path.length > 0)
      .sort((a, b) => b.path.length - a.path.length || a.s.site.localeCompare(b.s.site));
    for (const c of cands) {
      if (used.has(c.s.kind)) continue;
      const chain = [...c.path, { kind: c.s.kind, item: '', recipe: c.recipe }];
      const steps: ChainStep[] = chain.map((x) => {
        const s = at(x.kind)!;
        const job = pickJob(s, x.recipe);
        return {
          site: s.site,
          kind: x.kind,
          recipe: x.recipe,
          output: recipeOf(x.recipe)?.output ?? '',
          job: job ? { id: job.id, state: job.state, why: job.why, rep: job.rep, until: job.until, done: job.done, units: job.units, src: job.src } : null,
          near: s.near,
        };
      });
      // chains I take part in (a job of mine, or my goods in a box along it), and every chain of the village I stand in
      const mine = chain.some((x) => (at(x.kind)!.mine.length || Object.keys(at(x.kind)!.box).length) > 0);
      if (!mine && !steps.some((x) => x.near)) continue;
      const links: ChainLink[] = chain.slice(0, -1).map((x, i) => {
        const next = steps[i + 1]!;
        const per = recipeOf(next.recipe)?.cost[x.item as never] ?? 0;
        return { item: x.item, have: villageBoxTotal(p, pid, v, x.item), need: per * (next.job?.units ?? 1), short: next.job?.why === 'inputs' };
      });
      const k = links.findIndex((l) => l.short);
      chain.forEach((x) => used.add(x.kind));
      out.push({ v, steps, links, fix: k >= 0 ? k : null, mine });
    }
  }
  return out;
}

/** I-G5: one tap «▶ Run the whole chain»: matched standing orders on every step (the last makes `units` a batch). */
export interface ChainRunStep {
  site: string;
  recipe: string;
  units: number;
  /** Already running a standing / chain order of mine there: left as it is. */
  skip: boolean;
  /** The first batch waits for goods from the step before. */
  wait: boolean;
}
export interface ChainRun {
  ok: boolean;
  reason?: 'far' | 'need' | 'limit' | 'bad';
  steps: ChainRunStep[];
  /** Coins held for every batch of every step. */
  wage: number;
  /** Side inputs (not made in the village) taken from the bag for all batches, summed over the steps. */
  bag: Record<string, number>;
  cmds: Array<{ type: 'jobStart'; site: string; units: number; recipe: string; chain: true; repeat: number; feed?: number }>;
  /** I-G8: the chain ends in village food (mill → bakery): its last step keeps the village fed. */
  food: boolean;
}
export const CHAIN_UNITS = 2;
export const CHAIN_REPEAT = 3;

export function chainRun(state: GameState, c: VillageChain, units = CHAIN_UNITS, repeat = CHAIN_REPEAT): ChainRun {
  const u: number[] = new Array(c.steps.length).fill(0);
  u[c.steps.length - 1] = units;
  for (let i = c.steps.length - 2; i >= 0; i--) {
    const next = c.steps[i + 1]!;
    const need = (recipeOf(next.recipe)?.cost[c.links[i]!.item as never] ?? 0) * u[i + 1]!;
    u[i] = Math.max(1, Math.ceil(need / Math.max(1, recipeOf(c.steps[i]!.recipe)?.qty ?? 1)));
  }
  const last = c.steps.length - 1;
  const food = feedUnits(c.steps[last]!.output) > 0;
  const out: ChainRun = { ok: true, steps: [], wage: 0, bag: {}, cmds: [], food };
  c.steps.forEach((st, i) => {
    const skip = !!st.job && (st.job.rep > 0 || st.job.src === 'box' || st.job.why === 'inputs' || st.job.why === 'stocked');
    const q = jobQuote(state, st.site, u[i]!, st.recipe, { repeat, chain: true });
    out.steps.push({ site: st.site, recipe: st.recipe, units: u[i]!, skip, wait: i > 0 || !!q.wait });
    if (skip) return;
    if (!q.ok && q.reason !== 'need') {
      out.ok = false;
      out.reason ??= q.reason;
    }
    out.wage += q.wage;
    for (const [k, n] of Object.entries(q.inputs)) out.bag[k] = (out.bag[k] ?? 0) + n;
    out.cmds.push({ type: 'jobStart', site: st.site, units: u[i]!, recipe: st.recipe, chain: true, repeat, ...(food && i === last ? { feed: CHAIN_FEED } : {}) });
  });
  if (!out.cmds.length) return { ...out, ok: false, reason: out.reason ?? 'bad' };
  if (out.ok && (state.coins < out.wage || Object.entries(out.bag).some(([k, n]) => plainTotal(state.inventory, k as never) < n))) {
    out.ok = false;
    out.reason = 'need';
  }
  return out;
}
