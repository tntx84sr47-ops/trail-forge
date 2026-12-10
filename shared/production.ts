/**
 * ITEMS E08: one production job engine. A site (v1: a sawmill in every village) runs jobs from a recipe with worker slots:
 *  - at start the owner's inputs are reserved (taken from the bag into the job) and the full wage is escrowed (coins);
 *  - work advances with sim time only (deterministic, no rolls for plain outputs), unit by unit, `slots` jobs at a time,
 *    first come first served; a unit finishes exactly once: inputs consumed, output put in the owner's box at the site,
 *    its wage paid to the village treasury (the workers' households);
 *  - full site storage blocks the job (it waits, nothing is deleted) until someone claims their box;
 *  - cancel refunds the remaining inputs and the unpaid wage; finished output stays in the box;
 *  - everything lives in `state.market.prod` and is saved with the world (restart resumes where it stopped).
 * The first site: sawmill, recipe craft_plank (1 wood → 2 planks, 2 s per unit per worker), so 100 wood → 200 planks.
 */
import type { GameEvent, GameState, NpcState } from './types.ts';
import { RECIPES, type ItemId } from './data.ts';
import { addItem, plainTotal, takePlain } from './inventory.ts';
import { claimTx, ensureMarket, MARKET_PAD, txSeen, villageMarket } from './market.ts';
import { repeatOf, takeVillageBoxes, untilOf, villageBoxTotal } from './production-chain.ts'; // I-F5 village chains + standing orders
import { itemPrice } from './economy.ts'; // I-E10 smith fee (value of the repair materials)
import { isKeeper } from './shop-keeper.ts'; // ==== LEAD ==== G-5b
import { helpAdd, helperXp, helpersBySite } from './shop-work.ts'; // ==== LEAD ==== G-5c
import productionJson from '../data/production.json';
import { crewFed, fedMul, SHARP, siteCond, siteRepairCost, siteSpeedMul, smithRepairCoins, wearSite, type WearStore } from './site-upkeep.ts'; // I-E7 / I-E8 / I-E10
import { logProd, prodSeen, type LogStore } from './production-log.ts'; // I-G1 production journal
import { autoFeed, feedTargetOf, feedUnits } from './village-feed.ts'; // I-G6 / I-G7

export interface SiteKind {
  /** Default recipe (and the only one unless `recipes` lists more). */
  recipe: string;
  /** I-D3a: every recipe this workshop can run (the job carries the chosen one). */
  recipes?: string[];
  /** Worker slots: jobs that run at the same time. */
  slots: number;
  /** Items the site keeps for owners (all boxes together); a unit that would overflow it waits. */
  outCap: number;
  /** Coins per unit of work, paid to the village treasury as the unit finishes. */
  wage: number;
  /** E09: village professions that volunteer for this site. */
  crew: string[];
  /** E09: work speed by profession (default 1). */
  skill?: Record<string, number>;
  /** IP1: villages that have this workshop (absent = every village). */
  where?: string[];
}
/** IP1: the workshop catalog lives in data/production.json (sawmill, tannery, ropewalk, weaver, kiln). */
export const SITE_KINDS: Record<string, SiteKind> = JSON.parse(JSON.stringify((productionJson as { sites: Record<string, SiteKind> }).sites));
/** IP1: does this village have a workshop of this kind? A kind whose `where` names no village of this world is everywhere. */
export function siteHere(state: GameState, kind: string, v: string): boolean {
  const w = SITE_KINDS[kind]?.where;
  if (!w?.length || !state.villages.some((x) => w.includes(x.id))) return true;
  return w.includes(v);
}
/** I-D3a: recipes a workshop kind can run (the default first). */
export const siteRecipes = (spec: SiteKind): string[] => (spec.recipes?.length ? [...new Set([spec.recipe, ...spec.recipes])] : [spec.recipe]);
export const MAX_UNITS = 500;
export const MAX_JOBS = 3; // open jobs per member per site
/** Longest stretch of sim time one tick catches up (a paused / restarted world never jumps further at once). */
export const MAX_CATCHUP = 3600;

export type JobState = 'queued' | 'running' | 'blocked' | 'idle' | 'starved' | 'stocked'; // I-F5 starved: a repeat waits for inputs in my boxes; I-G3 stocked: my boxes hold its target
export interface Job {
  id: string;
  site: string;
  pid: string;
  recipe: string;
  units: number;
  /** Units finished (inputs consumed, output boxed, wage paid). */
  done: number;
  /** Work-seconds into the current unit (a faster worker adds more per second). */
  prog: number;
  /** Inputs still reserved for the units not done yet. */
  res: Record<string, number>;
  /** Wage still held for the units not done yet. */
  esc: number;
  state: JobState;
  t: number;
  /** I-F5: batches still to repeat after this one (wage escrowed in `esc`, inputs taken from my boxes in the village). */
  rep?: number;
  /** I-F5: this job's first batch took its inputs from my boxes in the village, not the bag. */
  src?: 'box';
  /** I-G3 keep stocked: the next batch starts only while my boxes in the village hold fewer than this many of its output. */
  until?: number;
  /** I-G5 chain order: inputs another workshop of this village makes come from my boxes there, batch by batch … */
  chain?: true;
  /** … and the other («side») inputs of every batch not started yet were taken from the bag at start and wait here. */
  side?: Record<string, number>;
  /** I-G7 keep the village fed: while the village food store is below this, finished food goes there from my box (paid). */
  feed?: number;
}
export interface Prod {
  seq: number;
  /** Sim time of the last tick. */
  t: number;
  jobs: Job[];
  /** pid → site → item → qty: finished output waiting to be claimed at the site. */
  box: Record<string, Record<string, Record<string, number>>>;
  /** E09: wages earned per village worker (a statistic: the coins themselves are in the village treasury). */
  earn?: Record<string, number>;
  /** I-E7: tool condition per site (absent = 100), shared/site-upkeep.ts. */
  wear?: WearStore['wear'];
  /** G-5c: members standing in a workshop crew: member id → site. */
  shift?: Record<string, string>;
  /** I-G1: per-member journal of workshop events + «last looked» mark (shared/production-log.ts). */
  log?: LogStore['log'];
  seen?: LogStore['seen'];
}

export type JobCommand =
  | { type: 'jobStart'; site: string; units: number; recipe?: string; txId?: string; quote?: { wage: number; n: number; item?: string }; src?: 'box'; repeat?: number; until?: number; chain?: true; feed?: number }
  | { type: 'jobCancel'; id: string; txId?: string }
  | { type: 'jobClaim'; site: string; txId?: string }
  | { type: 'siteRepair'; site: string; by?: 'smith'; txId?: string }
  | { type: 'prodSeen' };
export type JobResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'full' | 'stale';

interface Env {
  events: GameEvent[];
  bagCap?: () => number;
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });

export function ensureProd(state: GameState): Prod {
  const mk = ensureMarket(state) as { prod?: Prod };
  const p = mk.prod;
  if (p && Array.isArray(p.jobs) && p.box && typeof p.seq === 'number' && typeof p.t === 'number') return p;
  mk.prod = {
    seq: Number.isFinite(p?.seq) ? p!.seq : 0,
    t: Number.isFinite(p?.t) ? p!.t : state.simTime,
    jobs: Array.isArray(p?.jobs) ? p!.jobs : [],
    box: p?.box && typeof p.box === 'object' ? p.box : {},
    ...(p?.wear && typeof p.wear === 'object' ? { wear: p.wear } : {}),
    ...(p?.shift && typeof p.shift === 'object' ? { shift: p.shift } : {}), // G-5c
    ...(p?.log && typeof p.log === 'object' ? { log: p.log } : {}), // I-G1
    ...(p?.seen && typeof p.seen === 'object' ? { seen: p.seen } : {}),
  };
  return mk.prod;
}

/** `<kind>:<villageId>`; every village has a sawmill, the other workshops only where data/production.json puts them. */
export function siteInfo(state: GameState, site: string): { kind: string; spec: SiteKind; v: string } | null {
  const [kind, v] = site.split(':');
  const spec = kind ? SITE_KINDS[kind] : undefined;
  if (!spec || !v || !state.villages.some((x) => x.id === v) || !siteHere(state, kind!, v)) return null;
  return { kind: kind!, spec, v };
}
export const sitesOf = (state: GameState): string[] =>
  state.villages.flatMap((v) => Object.keys(SITE_KINDS).filter((k) => siteHere(state, k, v.id)).map((k) => `${k}:${v.id}`));

function nearSite(state: GameState, v: string): boolean {
  const m = villageMarket(state, v);
  if (!m) return false;
  const p = state.player.position;
  return Math.hypot(m.center.x - p.x, m.center.z - p.z) <= m.radius + MARKET_PAD;
}

const recipeOf = (id: string) => RECIPES.find((r) => r.id === id);
const unitTime = (recipe: string) => Math.max(0.1, recipeOf(recipe)?.meta?.time ?? 1);
/** Wage held for `units` units (whole coins, rounded up) and what is due once `done` of them finished. */
export const wageFor = (spec: SiteKind, units: number): number => Math.ceil(spec.wage * units);
const wageDue = (spec: SiteKind, units: number, done: number): number => (done >= units ? wageFor(spec, units) : Math.floor(spec.wage * done));

/** Items stored at a site for everybody. */
export function siteStored(p: Prod, site: string): number {
  let n = 0;
  for (const hubs of Object.values(p.box)) for (const n2 of Object.values(hubs[site] ?? {})) n += n2;
  return n;
}

/**
 * E08 "only after quote": exactly what a job of `units` would take and give, before anything moves. Pure over state, so the
 * panel can show it every frame and the server computes the same numbers. Inputs count every plain bag row (split stacks
 * too; graded or durable rows are never used as inputs). `eta` is rough: the work of the job at the speed of the worker
 * its slot would get, without the wait of a queued job (`queued`).
 */
export interface JobQuote {
  ok: boolean;
  reason?: 'bad' | 'far' | 'need' | 'limit';
  units: number;
  /** item → qty reserved from the bag at start. */
  inputs: Record<string, number>;
  /** item → plain qty in the bag now. */
  have: Record<string, number>;
  /** Coins escrowed at start, paid to the village as units finish. */
  wage: number;
  out: { item: string; n: number };
  /** Adults available for this site now (0 = the job waits until someone is free). */
  crew: number;
  queued: boolean;
  eta: number;
  /** I-G5 chain order: per batch, what comes from my boxes in this village (made by its workshops) … */
  box?: Record<string, number>;
  /** … and whether the first batch has to wait for it (the job starts waiting, its side inputs and wages held). */
  wait?: boolean;
}

/** I-G5: items that some workshop of village `v` makes (a chain order takes them from my boxes there). */
export function villageMakes(state: GameState, v: string): Set<string> {
  const out = new Set<string>();
  for (const [kind, spec] of Object.entries(SITE_KINDS)) if (siteHere(state, kind, v)) for (const rid of siteRecipes(spec)) { const o = recipeOf(rid)?.output; if (o) out.add(o); }
  return out;
}

export function jobQuote(state: GameState, site: string, units: number, recipe?: string, opt: { src?: 'box'; repeat?: number; chain?: boolean } = {}): JobQuote {
  const si = siteInfo(state, site);
  const rid = si && recipe && siteRecipes(si.spec).includes(recipe) ? recipe : si?.spec.recipe;
  const rec = si && rid && (!recipe || rid === recipe) ? recipeOf(rid) : undefined;
  const u = Number.isInteger(units) ? units : 0;
  const inputs: Record<string, number> = {};
  const have: Record<string, number> = {};
  const reps0 = repeatOf(opt.repeat) ?? 0;
  if (opt.chain && si) {
    // I-G5: side inputs of every batch from the bag now; the chain inputs from my boxes, batch by batch (may wait)
    const made = villageMakes(state, si.v);
    const box: Record<string, number> = {};
    for (const [k, n] of Object.entries(rec?.cost ?? {})) {
      if (made.has(k)) box[k] = (n ?? 0) * Math.max(0, u);
      else {
        inputs[k] = (n ?? 0) * Math.max(0, u) * (1 + reps0);
        have[k] = plainTotal(state.inventory, k);
      }
    }
    const pp = (state.market as { prod?: Prod } | undefined)?.prod;
    const wait = Object.entries(box).some(([k, n]) => villageBoxTotal(pp, state.activeId, si.v, k) < n);
    const q = jobQuote(state, site, units, recipe, { repeat: opt.repeat });
    if (q.reason === 'bad' || q.reason === 'far' || q.reason === 'limit') return { ...q, inputs, have, box, wait };
    return { ...q, inputs, have, box, wait, ...(state.coins < q.wage || Object.keys(inputs).some((k) => have[k]! < inputs[k]!) ? { ok: false, reason: 'need' as const } : { ok: true, reason: undefined }) };
  }
  for (const [k, n] of Object.entries(rec?.cost ?? {})) {
    inputs[k] = (n ?? 0) * Math.max(0, u);
    // I-F5: «from my boxes» counts the goods waiting for me in this village's workshops, not the bag
    have[k] = opt.src === 'box' && si ? villageBoxTotal((state.market as { prod?: Prod } | undefined)?.prod, state.activeId, si.v, k) : plainTotal(state.inventory, k);
  }
  const reps = repeatOf(opt.repeat) ?? 0;
  const wage = si ? wageFor(si.spec, Math.max(0, u)) * (1 + reps) : 0; // I-F5: every repeat's wage is escrowed at start
  const out = { item: rec?.output ?? '', n: (rec?.qty ?? 0) * Math.max(0, u) };
  const q: JobQuote = { ok: false, units: u, inputs, have, wage, out, crew: 0, queued: false, eta: 0 };
  if (!si || !rec || !(rec.qty > 0) || u < 1 || u > MAX_UNITS) return { ...q, reason: 'bad' };
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  const ahead = (p?.jobs ?? []).filter((j) => j.site === site).length;
  const crew = crews(state, [site]).get(site) ?? [];
  const w = crew[Math.min(ahead, crew.length - 1)];
  q.crew = crew.length;
  q.queued = ahead >= si.spec.slots;
  q.eta = Math.ceil((u * unitTime(rec.id)) / (w?.speed ?? 1));
  if (!nearSite(state, si.v)) return { ...q, reason: 'far' };
  if ((p?.jobs ?? []).filter((j) => j.pid === state.activeId && j.site === site).length >= MAX_JOBS) return { ...q, reason: 'limit' };
  if (state.coins < wage || Object.keys(inputs).some((k) => have[k]! < inputs[k]!)) return { ...q, reason: 'need' };
  return { ...q, ok: true };
}

export function jobStart(state: GameState, env: Env, cmd: Extract<JobCommand, { type: 'jobStart' }>): JobResult {
  const pid = state.activeId;
  const si = siteInfo(state, cmd.site);
  const units = cmd.units;
  if (!si || typeof units !== 'number' || !Number.isInteger(units) || units < 1 || units > MAX_UNITS) return 'bad';
  if (cmd.recipe !== undefined && (typeof cmd.recipe !== 'string' || !siteRecipes(si.spec).includes(cmd.recipe))) return 'bad';
  const rec = recipeOf(cmd.recipe ?? si.spec.recipe);
  if (!rec || !(rec.qty > 0)) return 'bad';
  const reps = repeatOf(cmd.repeat); // I-F5
  if (reps === null || (cmd.src !== undefined && cmd.src !== 'box')) return 'bad';
  if (cmd.chain !== undefined && (cmd.chain !== true || cmd.src !== undefined)) return 'bad'; // I-G5: a chain order picks its own sources
  const until = untilOf(cmd.until); // I-G3: only a standing order can keep a stock
  if (until === null || (until && !reps)) return 'bad';
  const feed = feedTargetOf(cmd.feed); // I-G7: only food can feed the village
  if (feed === null || (feed && !(feedUnits(rec.output) > 0))) return 'bad';
  if (txSeen(state, cmd.txId)) return 'dup';
  const q = jobQuote(state, cmd.site, units, rec.id, { src: cmd.src, repeat: reps, chain: cmd.chain });
  // a client that showed a quote sends it back: if the price or the output changed meanwhile, nothing moves
  if (cmd.quote && (cmd.quote.wage !== q.wage || cmd.quote.n !== q.out.n || (cmd.quote.item !== undefined && cmd.quote.item !== q.out.item))) {
    toast(env, 'toast.job_stale', undefined, pid);
    return 'stale';
  }
  if (!q.ok) {
    if (q.reason === 'far') toast(env, 'toast.market_far', undefined, pid);
    else if (q.reason === 'limit') toast(env, 'toast.job_limit', { n: MAX_JOBS }, pid);
    else toast(env, 'toast.need', undefined, pid);
    return q.reason ?? 'bad';
  }
  const p = ensureProd(state);
  claimTx(state, cmd.txId);
  if (cmd.src === 'box') takeVillageBoxes(p, pid, si.v, q.inputs); // I-F5 chain: the quote checked they are all there
  else for (const [k, n] of Object.entries(q.inputs)) takePlain(state.inventory, k as ItemId, n);
  // I-G5 chain order: side inputs of every batch are held in the job; the first batch's chain inputs come from my boxes now,
  // or the job starts waiting for them (like a starved repeat, restartJob takes them when they arrive)
  let side: Record<string, number> | undefined;
  let res: Record<string, number> = { ...q.inputs };
  let wait = false;
  if (cmd.chain) {
    side = { ...q.inputs };
    const per = Object.fromEntries(Object.entries(q.inputs).map(([k, n]) => [k, n / (1 + reps)]));
    wait = !!q.wait || (Object.keys(q.box ?? {}).length > 0 && !takeVillageBoxes(p, pid, si.v, q.box!));
    if (wait) res = {};
    else {
      res = { ...q.box, ...per };
      for (const k of Object.keys(per)) side[k] = (side[k] ?? 0) - per[k]!;
    }
  }
  state.coins -= q.wage;
  p.seq += 1;
  p.jobs.push({
    id: `J${p.seq}`,
    site: cmd.site,
    pid,
    recipe: rec.id,
    units,
    done: wait ? units : 0, // I-G5: a waiting chain order is a «finished» batch that restartJob starts again
    prog: 0,
    res,
    esc: q.wage,
    state: wait ? 'starved' : 'queued',
    t: state.simTime,
    ...(wait ? { rep: reps + 1 } : reps ? { rep: reps } : {}),
    ...(cmd.chain ? { chain: true as const, side: side! } : {}),
    ...(cmd.src === 'box' ? { src: 'box' as const } : {}),
    ...(until ? { until } : {}),
    ...(feed ? { feed } : {}),
  });
  toast(env, 'toast.job_started', { n: q.out.n, item: rec.output }, pid);
  return 'ok';
}

export function jobCancel(state: GameState, env: Env, cmd: Extract<JobCommand, { type: 'jobCancel' }>): JobResult {
  const pid = state.activeId;
  const p = ensureProd(state);
  const j = p.jobs.find((x) => x.id === cmd.id && x.pid === pid);
  if (!j) return 'bad';
  const si = siteInfo(state, j.site);
  if (si && !nearSite(state, si.v)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (!claimTx(state, cmd.txId)) return 'dup';
  for (const [k, n] of Object.entries(j.res)) if (n > 0) addItem(state.inventory, k as ItemId, n);
  for (const [k, n] of Object.entries(j.side ?? {})) if (n > 0) addItem(state.inventory, k as ItemId, n); // I-G5
  state.coins += j.esc;
  p.jobs.splice(p.jobs.indexOf(j), 1);
  toast(env, 'toast.job_cancelled', undefined, pid);
  return 'ok';
}

export function jobClaim(state: GameState, env: Env, cmd: Extract<JobCommand, { type: 'jobClaim' }>): JobResult {
  const pid = state.activeId;
  const p = ensureProd(state);
  const si = siteInfo(state, cmd.site);
  const box = p.box[pid]?.[cmd.site];
  if (!si || !box || !Object.keys(box).length) return 'bad';
  if (!nearSite(state, si.v)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (!claimTx(state, cmd.txId)) return 'dup';
  const cap = env.bagCap?.() ?? Infinity;
  let full = false;
  for (const [item, n] of Object.entries(box)) {
    if (!state.inventory.some((r) => r.id === item && r.g === undefined && r.dur === undefined && r.uid === undefined) && state.inventory.length >= cap) {
      full = true;
      continue;
    }
    addItem(state.inventory, item as ItemId, n);
    delete box[item];
  }
  if (!Object.keys(box).length) delete p.box[pid]![cmd.site];
  if (p.box[pid] && !Object.keys(p.box[pid]!).length) delete p.box[pid];
  toast(env, full ? 'toast.bag_full' : 'toast.job_claimed', undefined, pid);
  return full ? 'full' : 'ok';
}

/**
 * E09: who may work. Adults only (never a child or an elder, by role or profession), not hired by a player, not knocked
 * out, not hostile. Volunteering is by profession (SiteKind.crew).
 */
export function canWork(n: NpcState): boolean {
  if (n.role === 'child' || n.role === 'elder' || n.profession === 'child' || n.profession === 'elder') return false;
  if (isKeeper(n)) return false; // ==== LEAD ==== G-5b a shopkeeper works one job: no second shift at a site
  return !(n.hiredT > 0) && !(n.knockedOutT > 0) && !n.hostile;
}
export interface CrewMember {
  id: string;
  profession: string;
  speed: number;
}
/**
 * E09: the crew of every site with work to do, recomputed each tick (stable order by NPC id, so it is deterministic and
 * survives save / load). One person works at one site at a time (no double shift); a site gets at most `slots` people.
 */
export function crews(state: GameState, sites: Iterable<string>): Map<string, CrewMember[]> {
  const taken = new Set<string>();
  const out = new Map<string, CrewMember[]>();
  for (const site of [...new Set(sites)].sort()) {
    const si = siteInfo(state, site);
    if (!si) continue;
    const list: CrewMember[] = [];
    const pool = state.npcs
      .filter((n) => n.villageId === si.v && si.spec.crew.includes(n.profession) && canWork(n) && !taken.has(n.id))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const n of pool) {
      if (list.length >= si.spec.slots) break;
      taken.add(n.id);
      list.push({ id: n.id, profession: n.profession, speed: si.spec.skill?.[n.profession] ?? 1 });
    }
    out.set(site, list);
  }
  return out;
}

/**
 * World tick. Per site the first `slots` jobs (FIFO) work; each finished unit consumes its reserved inputs, boxes the
 * output and pays its wage, exactly once. Arithmetic, no per-second loop: a long gap costs the same as a short one.
 */
export function tickJobs(state: GameState, env: Env): void {
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  if (!p) return;
  const dt = Math.max(0, Math.min(MAX_CATCHUP, state.simTime - p.t));
  p.t = state.simTime;
  if (!p.jobs.length || dt <= 0) return;
  const bySite = new Map<string, Job[]>();
  for (const j of p.jobs) bySite.set(j.site, [...(bySite.get(j.site) ?? []), j]);
  const finished: Job[] = [];
  const crewOf = crews(state, bySite.keys());
  const helpers = helpersBySite(state); // ==== LEAD ==== G-5c
  for (const [site, jobs] of bySite) {
    const si = siteInfo(state, site);
    if (!si) continue;
    const vil = state.villages.find((x) => x.id === si.v)!;
    const crew = crewOf.get(site) ?? [];
    const toolMul = siteSpeedMul(siteCond(p, site)) * fedMul(vil); // I-E7 worn tools, I-E8 a village out of food: slower, never stopped
    for (const j of jobs) if (j.state === 'starved' || j.state === 'stocked') restartJob(p, j, si.v, env, state.simTime); // I-F5 goods arrived? I-G3 stock dropped?
    const live = jobs.filter((j) => j.state !== 'starved' && j.state !== 'stocked'); // a waiting repeat holds no worker slot
    for (const [i, j] of live.entries()) {
      if (i >= si.spec.slots) {
        j.state = 'queued';
        continue;
      }
      const hp = helpers.get(site)?.[i]; // G-5c: a member standing at this job
      const w = crew[i] ?? (hp ? { id: '', profession: '', speed: 0 } : undefined);
      if (!w) {
        j.state = 'idle'; // a slot but nobody to work it (everyone busy, hired, resting): the job just waits
        continue;
      }
      const rec = recipeOf(j.recipe);
      if (!rec) continue;
      const T = unitTime(j.recipe);
      const left = j.units - j.done;
      const room = Math.floor((si.spec.outCap - siteStored(p, site)) / rec.qty);
      const work = dt * (w.speed + (hp ? helpAdd(state, hp, j.recipe) : 0)) * toolMul;
      let k = Math.min(left, Math.floor((j.prog + work) / T));
      const blocked = k > room;
      k = Math.max(0, Math.min(k, room));
      if (k > 0) {
        for (const [item, n] of Object.entries(rec.cost)) j.res[item] = Math.max(0, (j.res[item] ?? 0) - (n ?? 0) * k);
        const box = ((p.box[j.pid] ??= {})[site] ??= {});
        box[rec.output] = (box[rec.output] ?? 0) + rec.qty * k;
        if (j.feed) {
          const fed = autoFeed(state, p, j.pid, site, si.v, rec.output, j.feed, env); // I-G7
          if (fed) logProd(p, j.pid, { t: state.simTime, k: 'fed', site, item: rec.output, n: fed.n, w: fed.pay });
        }
        const pay = wageDue(si.spec, j.units, j.done + k) - wageDue(si.spec, j.units, j.done);
        j.esc -= pay;
        vil.stock.coins += pay;
        if (hp) helperXp(state, env, hp, j.recipe, k, helpers.get(site) ?? []); // G-5c / G-7
        if (pay > 0 && w.id) (p.earn ??= {})[w.id] = (p.earn[w.id] ?? 0) + pay;
        j.done += k;
        const c0 = siteCond(p, site);
        wearSite(p, site, k * T); // I-E7
        if (c0 >= SHARP && siteCond(p, site) < SHARP) logProd(p, j.pid, { t: state.simTime, k: 'worn', site }); // I-G1 tools just went dull
      }
      if (j.done >= j.units) {
        if ((j.rep ?? 0) > 0) {
          // I-F5 standing order: this batch is done, the next one starts from my boxes here (or waits for them)
          toast(env, 'toast.job_done', { n: j.units * rec.qty, item: rec.output }, j.pid);
          logProd(p, j.pid, { t: state.simTime, k: 'done', site, item: rec.output, n: j.units * rec.qty, w: wageFor(si.spec, j.units) }); // I-G1
          restartJob(p, j, si.v, env, state.simTime);
          continue;
        }
        finished.push(j);
        logProd(p, j.pid, { t: state.simTime, k: 'done', site, item: rec.output, n: j.units * rec.qty, w: wageFor(si.spec, j.units) }); // I-G1
        continue;
      }
      if (blocked) {
        if (j.state !== 'blocked') toast(env, 'toast.job_blocked', undefined, j.pid);
        if (j.state !== 'blocked') logProd(p, j.pid, { t: state.simTime, k: 'full', site, item: rec.output }); // I-G1
        j.state = 'blocked';
        j.prog = T; // the unit is ready, waiting for room
      } else {
        j.state = 'running';
        j.prog = k > 0 ? j.prog + work - k * T : j.prog + work;
      }
    }
  }
  for (const j of finished) {
    p.jobs.splice(p.jobs.indexOf(j), 1);
    const rec = recipeOf(j.recipe)!;
    toast(env, 'toast.job_done', { n: j.units * rec.qty, item: rec.output }, j.pid);
  }
}

/**
 * I-F5: start the next batch of a standing order from the owner's boxes in the village (all inputs or nothing); otherwise
 * the job waits as 'starved' (toast once). Its next wage is already in `esc`.
 */
function restartJob(p: Prod, j: Job, v: string, env: Env, now: number): boolean {
  const rec = recipeOf(j.recipe);
  if (!rec || !((j.rep ?? 0) > 0)) return false;
  if (j.until && villageBoxTotal(p, j.pid, v, rec.output) >= j.until) {
    // I-G3 keep stocked: my boxes here hold the target → wait (no slot, no inputs taken) until I take or sell some
    j.state = 'stocked';
    j.done = j.units;
    j.prog = 0;
    return false;
  }
  const need: Record<string, number> = {};
  const sidePer: Record<string, number> = {};
  for (const [k, n] of Object.entries(rec.cost)) {
    if (j.chain && (j.side?.[k] ?? 0) > 0) sidePer[k] = (n ?? 0) * j.units; // I-G5: held at start
    else need[k] = (n ?? 0) * j.units;
  }
  if (Object.keys(need).length && !takeVillageBoxes(p, j.pid, v, need)) {
    if (j.state !== 'starved') toast(env, 'toast.job_starved', { item: rec.output }, j.pid);
    if (j.state !== 'starved') logProd(p, j.pid, { t: now, k: 'starved', site: j.site, item: rec.output }); // I-G1
    j.state = 'starved';
    j.done = j.units;
    j.prog = 0;
    return false;
  }
  j.res = { ...need, ...sidePer };
  for (const [k, n] of Object.entries(sidePer)) {
    j.side![k] = Math.max(0, (j.side![k] ?? 0) - n);
    if (!j.side![k]) delete j.side![k];
  }
  j.done = 0;
  j.prog = 0;
  j.rep = (j.rep ?? 0) - 1;
  if (!j.rep) delete j.rep;
  j.state = 'queued';
  return true;
}

/** Read model for the site panel (Grok G12/G13): pure over replicated state. */
export function jobView(state: GameState, pid: string, site: string) {
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  const si = siteInfo(state, site);
  const vil = si ? state.villages.find((x) => x.id === si.v) : undefined; // I-E8
  const jobs = (p?.jobs ?? []).filter((j) => j.site === site);
  let ahead = 0; // seconds of work before a queued job gets a slot (rough: slot-less FIFO)
  const rows = jobs.map((j, i) => {
    const T = unitTime(j.recipe); // I-D3a: each job its own recipe
    const rest = j.state === 'starved' || j.state === 'stocked' ? 0 : ((j.units - j.done) * T - (j.state === 'running' ? j.prog : 0)) / (siteSpeedMul(siteCond(p, site)) * fedMul(vil)); // I-E7 / I-E8; I-F5 a starved repeat waits for goods, not time
    const eta = si && i >= si.spec.slots ? ahead / si.spec.slots + rest : rest;
    ahead += rest;
    return { id: j.id, mine: j.pid === pid, units: j.units, done: j.done, state: j.state, eta: Math.max(0, Math.ceil(eta)), recipe: j.recipe, rep: j.rep ?? 0, src: j.src ?? null, until: j.until ?? 0, chain: !!j.chain, feed: j.feed ?? 0 }; // I-F5 rep / src, I-G3 until, I-G5 chain
  });
  const crew = si ? (crews(state, [site]).get(site) ?? []) : [];
  return {
    crew,
    site: si ? { id: site, kind: si.kind, village: si.v, near: state.activeId === pid ? nearSite(state, si.v) : null, slots: si.spec.slots, outCap: si.spec.outCap, stored: p ? siteStored(p, site) : 0, recipe: si.spec.recipe, recipes: siteRecipes(si.spec), wagePerUnit: si.spec.wage } : null,
    jobs: rows,
    box: { ...(p?.box[pid]?.[site] ?? {}) },
    /** I-E7: tool condition, its speed factor and what a repair costs now. */
    tools: { cond: Math.round(siteCond(p, site)), mul: siteSpeedMul(siteCond(p, site)), repair: siteRepairCost(p, site), smith: smithRepairCoins(siteRepairCost(p, site), itemPrice) },
    /** I-E8: is the village fed (food in stock)? An unfed crew works at ×fedMul. */
    fed: { ok: crewFed(vil), mul: fedMul(vil) },
  };
}

/** I-E7: repair this workshop's tools to 100 with the member's own wood + scrap (at the workshop, exactly once). */
export function siteRepair(state: GameState, env: Env, cmd: Extract<JobCommand, { type: 'siteRepair' }>): JobResult {
  const pid = state.activeId;
  const si = siteInfo(state, cmd.site);
  if (!si) return 'bad';
  const p = ensureProd(state);
  const cost = siteRepairCost(p, cmd.site);
  if (!Object.keys(cost).length) return 'bad';
  if (txSeen(state, cmd.txId)) return 'dup';
  if (!nearSite(state, si.v)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (cmd.by === 'smith') {
    // I-E10: the village smith does it for coins, paid into the village treasury
    const fee = smithRepairCoins(cost, itemPrice);
    const vil = state.villages.find((x) => x.id === si.v);
    if (!vil || state.coins < fee) {
      toast(env, 'toast.need', undefined, pid);
      return 'need';
    }
    claimTx(state, cmd.txId);
    state.coins -= fee;
    vil.stock.coins += fee;
    (p.wear ??= {})[cmd.site] = 100;
    toast(env, 'toast.site_smith', { n: fee }, pid);
    return 'ok';
  }
  if (Object.entries(cost).some(([k, n]) => plainTotal(state.inventory, k as ItemId) < n)) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  for (const [k, n] of Object.entries(cost)) takePlain(state.inventory, k as ItemId, n);
  (p.wear ??= {})[cmd.site] = 100;
  toast(env, 'toast.site_repaired', undefined, pid);
  return 'ok';
}

/** I-G1: the member marks their production journal read (the board's «✓ Got it»). */
export function jobSeen(state: GameState): JobResult {
  return prodSeen(ensureProd(state), state.activeId, state.simTime) === 'ok' ? 'ok' : 'bad';
}
