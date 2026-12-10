/**
 * ITEMS I-F — «📋 Производство / Production board»: one read model over every workshop of the world for one member
 * (coord/QA.md ITEMS IQ1/IQ4 «logistics dashboard, profit and demand»). Pure over replicated state, no money paths:
 *  - every site: crew free / slots busy / queue, tool condition (I-E7), crew fed (I-E8), storage room, and the BLOCKERS
 *    that slow or stop it, each with the fix the game already offers (repair / smith, sell the village food, claim the box);
 *  - my jobs everywhere: progress, ETA, and why a job is not running (queue, no worker free, box full, slowed);
 *  - profit: each recipe's inputs at the workshop's own exchange hub (IP4/IP5 reference price), its output
 *    inputs and wage — sold where it fetches most (a real bid, or the caravan's) — and demand = the bids there now;
 *  - best: the most profitable job per unit right now (anywhere, and among the workshops I stand at) — transport is the
 *    player's own: the board says where to sell, the freight / saddlebag / cart carry it.
 * Claims are the existing per-site `jobClaim` commands (server checks the distance); the board only lists them.
 */
import { villageChains, type VillageChain } from './production-chains.ts'; // I-G4 chain view
import type { GameState } from './types.ts';
import { RECIPES } from './data.ts';
import { MARKET_PAD, villageMarket } from './market.ts';
import { bookDepth, BOOK_ITEMS, CARAVAN, caravanRefRaw, exchangeHubs } from './orderbook.ts';
import { crews, jobView, siteInfo, siteRecipes, sitesOf, siteStored, type Prod } from './production.ts';
import { SHARP } from './site-upkeep.ts';
import { hubFor } from './workshop-worth.ts';
import { frQuote } from './freight.ts'; // I-F3 what a courier charges to carry the output to where it sells
import { villageFood } from './village-feed.ts'; // I-G9 food watch

export type Blocker = 'tools' | 'hungry' | 'full' | 'nocrew' | 'queue' | 'inputs' | 'stocked' | 'feeding'; // I-F5 inputs: a repeat waits for goods in my boxes; I-G5 feeding: a chain order whose feeder of mine is at work
export interface BoardFix {
  blocker: Blocker;
  /** What fixes it: repair (materials or smith coins), sell food to the village, claim boxes here, or just wait. */
  fix: 'repair' | 'food' | 'claim' | 'wait';
  /** tools: repair materials / smith coins; full: room left in units of storage; queue: seconds until a slot frees. */
  repair?: Record<string, number>;
  smith?: number;
  room?: number;
  wait?: number;
}
export interface BoardRecipe {
  recipe: string;
  output: string;
  /** Output per unit of work. */
  qty: number;
  /** Seconds per unit at this site now (crew speed × tools × food). */
  sec: number;
  /** Coins per unit: output where it sells best − inputs at the own hub − wage; null = not an exchange good. */
  net: number | null;
  /** The workshop's own hub (inputs priced there). */
  hub: string | null;
  /** Where the output sells best now (a hub id), at what price per item; `est` = no bid there, the caravan's likely bid. */
  sellAt: string | null;
  price: number | null;
  est: boolean;
  /** Seconds of your own crafting one unit saves (the recipe's bench time): the crew works while you are away. */
  saves: number;
  /** I-F3: coins per unit of work a courier asks to carry the output from the workshop to `sellAt` (a batch of
   *  FREIGHT_BATCH units priced together, like a real freight offer); 0 when it sells in the workshop's own village. */
  freight: number | null;
  /** I-F3: `net` − `freight`: what a unit really earns if you hire the carrying out. */
  netAfter: number | null;
  /** Buyers at `sellAt` now: best bid and how many units are bid (players, villages and caravans). */
  demand: { best: number; qty: number } | null;
}
export interface BoardJob {
  id: string;
  recipe: string;
  output: string;
  done: number;
  units: number;
  state: string;
  eta: number;
  /** Why it is not producing at full speed (none = running at full speed). */
  why: Blocker | null;
  /** I-F5: batches still to repeat; `src` 'box' = this order takes its inputs from my boxes in the village. */
  rep: number;
  src: 'box' | null;
  /** I-G3: keep-stocked target (0 = off). */
  until: number;
  /** I-G5: a chain order (side inputs held, chain inputs from my boxes). */
  chain: boolean;
  /** I-G7: keeps the village food store at this (0 = off). */
  feed: number;
}
export interface BoardSite {
  site: string;
  kind: string;
  v: string;
  name: { ru: string; en: string } | null;
  near: boolean;
  dist: number | null;
  slots: number;
  /** Jobs at this site (everyone's), and how many of them hold a worker slot. */
  jobs: number;
  busy: number;
  crew: number;
  tools: number;
  fed: boolean;
  /** Combined speed factor (tools × food), 1 = full speed. */
  speed: number;
  stored: number;
  outCap: number;
  blockers: BoardFix[];
  mine: BoardJob[];
  /** My finished goods waiting in this site's box. */
  box: Record<string, number>;
  recipes: BoardRecipe[];
}
export interface BoardBest {
  site: string;
  v: string;
  sellAt: string | null;
  recipe: string;
  output: string;
  /** Coins per unit of work after the courier (BoardRecipe.netAfter). */
  net: number;
  near: boolean;
}
export interface ProductionBoard {
  sites: BoardSite[];
  /** Per village: the claim commands that empty my boxes there (one per workshop with something waiting). */
  claims: Record<string, Array<{ type: 'jobClaim'; site: string }>>;
  totals: { jobs: number; blocked: number; waiting: number; sites: number };
  /** I-G4: my chains per village (kiln → smelter → forge …), shared/production-chains.ts. */
  chains: VillageChain[];
  best: BoardBest | null;
  bestHere: BoardBest | null;
  /** I-G9: villages where I have a job or a box whose food store is empty or lasts under FOOD_LOW_DAYS (near first). */
  hungry: HungryVillage[];
}
export interface HungryVillage {
  v: string;
  food: number;
  days: number;
  near: boolean;
  dist: number | null;
  /** One of my workshops there (for the route). */
  site: string;
}

const recipeOf = (id: string) => RECIPES.find((r) => r.id === id);
const unitTime = (id: string) => Math.max(0.1, recipeOf(id)?.meta?.time ?? 1);

function demandAt(state: GameState, hub: string | null, item: string): BoardRecipe['demand'] {
  if (!hub || !BOOK_ITEMS.includes(item)) return null;
  const bids = bookDepth(state, hub, item, 50).bids;
  return { best: bids[0]?.price ?? 0, qty: bids.reduce((a, l) => a + l.qty, 0) };
}

/**
 * Coins one unit of work earns: inputs bought at the workshop's own hub at the reference price (IP5: what the exchange
 * values them at, so a processed good is worth exactly its inputs there) and the output SOLD — to the best real bid at a
 * hub, or, where nobody bids, to that hub's caravan at about reference × CARAVAN.bidMul (`est`). At one hub that is a loss
 * by design (no craft-and-sell loop); the profit is in carrying goods to the hub where they are dear, or to a buyer who
 * bids more. null = an input or the output is not an exchange good.
 */
function unitNet(
  state: GameState,
  hub: string | null,
  rec: NonNullable<ReturnType<typeof recipeOf>>,
  wage: number,
): { net: number; sellAt: string; price: number; est: boolean } | null {
  if (!hub || !BOOK_ITEMS.includes(rec.output)) return null;
  let inputs = 0;
  for (const [k, n] of Object.entries(rec.cost)) {
    const pr = BOOK_ITEMS.includes(k) ? caravanRefRaw(state, hub, k) : null;
    if (pr === null) return null;
    inputs += pr * (n ?? 0);
  }
  let best: { price: number; at: string; est: boolean } | null = null;
  for (const h of exchangeHubs(state)) {
    const bid = bookDepth(state, h, rec.output, 1).bids[0]?.price ?? 0;
    const ref = caravanRefRaw(state, h, rec.output) ?? 0;
    const price = bid > 0 ? bid : ref * CARAVAN.bidMul;
    if (price > 0 && (!best || price > best.price || (price === best.price && h === hub))) best = { price, at: h, est: !(bid > 0) };
  }
  return best ? { net: best.price * rec.qty - inputs - wage, sellAt: best.at, price: Math.round(best.price * 10) / 10, est: best.est } : null;
}

/** I-F3: units priced together for a courier (a real freight offer is one batch; per-unit pay falls with the batch). */
export const FREIGHT_BATCH = 20;
/** Coins per unit of work to carry its output from village `from` to `dest` (0 = same village; null = no route). */
function freightPerUnit(state: GameState, from: string, dest: string, item: string, qty: number): number | null {
  if (from === dest) return 0;
  const q = frQuote(state, from, dest, item, FREIGHT_BATCH * qty);
  return q ? q.pay / FREIGHT_BATCH : null;
}

/** Why one of my jobs is not producing at full speed (jobView row state + the site's slow-downs). */
function whyOf(state: string, speed: number, tools: number): Blocker | null {
  if (state === 'starved') return 'inputs';
  if (state === 'stocked') return 'stocked'; // I-G3: not a problem — my boxes hold the target
  if (state === 'blocked') return 'full';
  if (state === 'idle') return 'nocrew';
  if (state === 'queued') return 'queue';
  if (speed < 1) return tools < SHARP ? 'tools' : 'hungry';
  return null;
}

export function productionBoard(state: GameState, pid: string): ProductionBoard {
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  const all = sitesOf(state);
  const crewOf = crews(state, all);
  const pos = state.player?.position;
  const sites: BoardSite[] = [];
  const claims: ProductionBoard['claims'] = {};
  let best: BoardBest | null = null;
  let bestHere: BoardBest | null = null;
  const totals = { jobs: 0, blocked: 0, waiting: 0, sites: 0 };
  for (const site of all) {
    const si = siteInfo(state, site);
    if (!si) continue;
    const view = jobView(state, pid, site);
    const m = villageMarket(state, si.v);
    const dist = m && pos ? Math.hypot(m.center.x - pos.x, m.center.z - pos.z) : null;
    const near = !!m && dist !== null && dist <= m.radius + MARKET_PAD;
    const crew = crewOf.get(site) ?? [];
    // crews() hands people out site by site, so a site with no jobs may show people that a busier site would take; for the
    // board a free worker is anyone this site could get right now (its own call, like jobQuote does)
    const free = crew.length || (crews(state, [site]).get(site) ?? []).length;
    const speed = view.tools.mul * view.fed.mul;
    const jobs = (p?.jobs ?? []).filter((j) => j.site === site);
    const stored = p ? siteStored(p, site) : 0;
    const blockers: BoardFix[] = [];
    if (view.tools.cond < SHARP) blockers.push({ blocker: 'tools', fix: 'repair', repair: view.tools.repair, smith: view.tools.smith });
    if (!view.fed.ok) blockers.push({ blocker: 'hungry', fix: 'food' });
    const minQty = Math.min(...siteRecipes(si.spec).map((r) => recipeOf(r)?.qty ?? 1));
    if (si.spec.outCap - stored < minQty) blockers.push({ blocker: 'full', fix: 'claim', room: Math.max(0, si.spec.outCap - stored) });
    if (!free) blockers.push({ blocker: 'nocrew', fix: 'wait' });
    if (jobs.length >= si.spec.slots) {
      const firstFree = Math.min(...view.jobs.slice(0, si.spec.slots).map((r) => r.eta));
      blockers.push({ blocker: 'queue', fix: 'wait', wait: Number.isFinite(firstFree) ? firstFree : 0 });
    }
    const hub = hubFor(state, si.v);
    const w = crew[0] ?? crews(state, [site]).get(site)?.[0];
    const recipes: BoardRecipe[] = siteRecipes(si.spec).map((rid) => {
      const rec = recipeOf(rid);
      const sec = unitTime(rid) / Math.max(0.01, (w?.speed ?? 1) * speed);
      const u = rec ? unitNet(state, hub, rec, si.spec.wage) : null;
      const net = u === null ? null : Math.round(u.net * 10) / 10;
      const sellAt = u?.sellAt ?? hub;
      const fr = u && rec ? freightPerUnit(state, si.v, u.sellAt, rec.output, rec.qty) : null;
      const netAfter = u === null || fr === null ? null : Math.round((u.net - fr) * 10) / 10;
      return {
        recipe: rid,
        output: rec?.output ?? '',
        qty: rec?.qty ?? 0,
        sec: Math.round(sec * 10) / 10,
        net,
        hub,
        sellAt,
        price: u?.price ?? null,
        est: u?.est ?? true,
        saves: unitTime(rid),
        freight: fr === null ? null : Math.round(fr * 10) / 10,
        netAfter,
        demand: demandAt(state, sellAt, rec?.output ?? ''),
      };
    });
    for (const r of recipes) {
      if (r.netAfter === null || !(r.netAfter > 0) || !free) continue; // I-F3: only what still pays after the courier
      const b: BoardBest = { site, v: si.v, sellAt: r.sellAt, recipe: r.recipe, output: r.output, net: r.netAfter, near };
      if (!best || b.net > best.net) best = b;
      if (near && (!bestHere || b.net > bestHere.net)) bestHere = b;
    }
    const mine: BoardJob[] = view.jobs
      .filter((r) => r.mine)
      .map((r) => ({ id: r.id, recipe: r.recipe, output: recipeOf(r.recipe)?.output ?? '', done: r.done, units: r.units, state: r.state, eta: r.eta, why: whyOf(r.state, speed, view.tools.cond), rep: r.rep, src: r.src, until: r.until, chain: r.chain, feed: r.feed }));
    const box = view.box;
    const waiting = Object.values(box).reduce((a, n) => a + n, 0);
    if (waiting > 0) (claims[si.v] ??= []).push({ type: 'jobClaim', site });
    totals.jobs += mine.length;
    totals.blocked += mine.filter((j) => j.why === 'full' || j.why === 'nocrew' || j.why === 'inputs').length;
    totals.waiting += waiting;
    totals.sites += 1;
    sites.push({
      site,
      kind: si.kind,
      v: si.v,
      name: (m?.name as BoardSite['name']) ?? null,
      near,
      dist: dist === null ? null : Math.round(dist),
      slots: si.spec.slots,
      jobs: jobs.length,
      busy: Math.min(jobs.length, si.spec.slots),
      crew: free,
      tools: view.tools.cond,
      fed: view.fed.ok,
      speed: Math.round(speed * 100) / 100,
      stored,
      outCap: si.spec.outCap,
      blockers,
      mine,
      box,
      recipes,
    });
  }
  // mine first (jobs or a box), then the workshops I stand at, then by distance
  const rank = (s: BoardSite) => (s.mine.length || Object.keys(s.box).length ? 0 : 2) + (s.near ? 0 : 1);
  sites.sort((a, b) => rank(a) - rank(b) || (a.dist ?? 1e9) - (b.dist ?? 1e9) || (a.site < b.site ? -1 : a.site > b.site ? 1 : 0));
  // I-G5: a chain order waiting for an input that a job of mine in the same village is making is just the chain flowing
  // (transitive: the forge waits for the smelter that waits for the kiln at work — passes until nothing changes)
  for (let changed = true; changed; ) {
    changed = false;
    for (const st of sites)
      for (const j of st.mine) {
        if (j.why !== 'inputs' || !j.chain) continue;
        const eats = Object.keys(recipeOf(j.recipe)?.cost ?? {});
        const fed = sites.some((o) => o.v === st.v && o.mine.some((x) => x.why !== 'inputs' && x.why !== 'stocked' && eats.includes(x.output)));
        if (fed) {
          j.why = 'feeding';
          totals.blocked -= 1;
          changed = true;
        }
      }
  }
  return { sites, claims, totals, best, bestHere, chains: villageChains(p, pid, sites), hungry: hungryVillages(state, sites) }; // I-G4, I-G9
}

/** I-G9: the villages I work in that run out of food (their crews slow down, I-E8), the one I stand in first. */
function hungryVillages(state: GameState, sites: BoardSite[]): HungryVillage[] {
  const out = new Map<string, HungryVillage>();
  for (const s of sites) {
    if (!s.mine.length && !Object.keys(s.box).length) continue;
    const vf = villageFood(state, s.v);
    if (!vf?.low) continue;
    const o = out.get(s.v);
    if (!o) out.set(s.v, { v: s.v, food: vf.food, days: vf.days, near: s.near, dist: s.dist, site: s.site });
    else if (s.near) o.near = true;
  }
  return [...out.values()].sort((a, b) => Number(b.near) - Number(a.near) || (a.dist ?? 1e9) - (b.dist ?? 1e9) || (a.v < b.v ? -1 : 1));
}
