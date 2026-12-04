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
import { addItem, itemQty, takeItem } from './inventory.ts';
import { claimTx, ensureMarket, MARKET_PAD, txSeen, villageMarket } from './market.ts';

export interface SiteKind {
  recipe: string;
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
}
export const SITE_KINDS: Record<string, SiteKind> = {
  sawmill: { recipe: 'craft_plank', slots: 2, outCap: 1000, wage: 0.2, crew: ['lumberjack', 'builder', 'porter'], skill: { lumberjack: 1.25 } },
};
export const MAX_UNITS = 500;
export const MAX_JOBS = 3; // open jobs per member per site
/** Longest stretch of sim time one tick catches up (a paused / restarted world never jumps further at once). */
export const MAX_CATCHUP = 3600;

export type JobState = 'queued' | 'running' | 'blocked' | 'idle';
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
}

export type JobCommand =
  | { type: 'jobStart'; site: string; units: number; txId?: string }
  | { type: 'jobCancel'; id: string; txId?: string }
  | { type: 'jobClaim'; site: string; txId?: string };
export type JobResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'full';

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
  };
  return mk.prod;
}

/** `<kind>:<villageId>`; v1 every village has a sawmill. */
export function siteInfo(state: GameState, site: string): { kind: string; spec: SiteKind; v: string } | null {
  const [kind, v] = site.split(':');
  const spec = kind ? SITE_KINDS[kind] : undefined;
  if (!spec || !v || !state.villages.some((x) => x.id === v)) return null;
  return { kind: kind!, spec, v };
}
export const sitesOf = (state: GameState): string[] => state.villages.flatMap((v) => Object.keys(SITE_KINDS).map((k) => `${k}:${v.id}`));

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

export function jobStart(state: GameState, env: Env, cmd: Extract<JobCommand, { type: 'jobStart' }>): JobResult {
  const pid = state.activeId;
  const si = siteInfo(state, cmd.site);
  const units = cmd.units;
  if (!si || typeof units !== 'number' || !Number.isInteger(units) || units < 1 || units > MAX_UNITS) return 'bad';
  const rec = recipeOf(si.spec.recipe);
  if (!rec || !(rec.qty > 0)) return 'bad';
  if (!nearSite(state, si.v)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const p = ensureProd(state);
  if (p.jobs.filter((j) => j.pid === pid && j.site === cmd.site).length >= MAX_JOBS) {
    toast(env, 'toast.job_limit', { n: MAX_JOBS }, pid);
    return 'limit';
  }
  const need = Object.entries(rec.cost).map(([k, n]) => [k, (n ?? 0) * units] as const);
  const wage = wageFor(si.spec, units);
  if (state.coins < wage || need.some(([k, n]) => itemQty(state.inventory, k as ItemId) < n)) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  for (const [k, n] of need) takeItem(state.inventory, k as ItemId, n);
  state.coins -= wage;
  p.seq += 1;
  p.jobs.push({ id: `J${p.seq}`, site: cmd.site, pid, recipe: rec.id, units, done: 0, prog: 0, res: Object.fromEntries(need), esc: wage, state: 'queued', t: state.simTime });
  toast(env, 'toast.job_started', { n: units * rec.qty, item: rec.output }, pid);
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
  for (const [site, jobs] of bySite) {
    const si = siteInfo(state, site);
    if (!si) continue;
    const vil = state.villages.find((x) => x.id === si.v)!;
    const crew = crewOf.get(site) ?? [];
    for (const [i, j] of jobs.entries()) {
      if (i >= si.spec.slots) {
        j.state = 'queued';
        continue;
      }
      const w = crew[i];
      if (!w) {
        j.state = 'idle'; // a slot but nobody to work it (everyone busy, hired, resting): the job just waits
        continue;
      }
      const rec = recipeOf(j.recipe);
      if (!rec) continue;
      const T = unitTime(j.recipe);
      const left = j.units - j.done;
      const room = Math.floor((si.spec.outCap - siteStored(p, site)) / rec.qty);
      const work = dt * w.speed;
      let k = Math.min(left, Math.floor((j.prog + work) / T));
      const blocked = k > room;
      k = Math.max(0, Math.min(k, room));
      if (k > 0) {
        for (const [item, n] of Object.entries(rec.cost)) j.res[item] = Math.max(0, (j.res[item] ?? 0) - (n ?? 0) * k);
        const box = ((p.box[j.pid] ??= {})[site] ??= {});
        box[rec.output] = (box[rec.output] ?? 0) + rec.qty * k;
        const pay = wageDue(si.spec, j.units, j.done + k) - wageDue(si.spec, j.units, j.done);
        j.esc -= pay;
        vil.stock.coins += pay;
        if (pay > 0) (p.earn ??= {})[w.id] = (p.earn[w.id] ?? 0) + pay;
        j.done += k;
      }
      if (j.done >= j.units) {
        finished.push(j);
        continue;
      }
      if (blocked) {
        if (j.state !== 'blocked') toast(env, 'toast.job_blocked', undefined, j.pid);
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

/** Read model for the site panel (Grok G12/G13): pure over replicated state. */
export function jobView(state: GameState, pid: string, site: string) {
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  const si = siteInfo(state, site);
  const jobs = (p?.jobs ?? []).filter((j) => j.site === site);
  let ahead = 0; // seconds of work before a queued job gets a slot (rough: slot-less FIFO)
  const T = si ? unitTime(si.spec.recipe) : 1;
  const rows = jobs.map((j, i) => {
    const rest = (j.units - j.done) * T - (j.state === 'running' ? j.prog : 0);
    const eta = si && i >= si.spec.slots ? ahead / si.spec.slots + rest : rest;
    ahead += rest;
    return { id: j.id, mine: j.pid === pid, units: j.units, done: j.done, state: j.state, eta: Math.max(0, Math.ceil(eta)) };
  });
  const crew = si ? (crews(state, [site]).get(site) ?? []) : [];
  return {
    crew,
    site: si ? { id: site, kind: si.kind, village: si.v, near: state.activeId === pid ? nearSite(state, si.v) : null, slots: si.spec.slots, outCap: si.spec.outCap, stored: p ? siteStored(p, site) : 0, recipe: si.spec.recipe, wagePerUnit: si.spec.wage } : null,
    jobs: rows,
    box: { ...(p?.box[pid]?.[site] ?? {}) },
  };
}
