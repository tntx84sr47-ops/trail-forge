/**
 * LEAD G-5c — WORK SHIFTS (owner request 2026-12-08: work in a shop or at a workshop gives experience in the trade, and a member can
 * stand there himself instead of farming: learn the craft and help the output).
 *
 *  - shopStand {uid, on}: a family member (the owner or anyone the shop is shared with) stands at the counter. While he is there
 *    (online, within SHIFT_REACH) he calls the villagers in like a keeper (×KEEPER_FOOT walk-ins, no wage) and every unit sold
 *    (villagers and family buyers) trains the trade of the goods (a recipe's category, else the resource's gatherer) by 1 XP.
 *  - jobShift {site, on}: a member joins the crew of a workshop of the village he is in. He works one job alongside its crew:
 *    +HELP_BASE (+HELP_PER_RANK per rank in that trade) work speed, and every unit finished under his hands is 1 XP in the
 *    recipe's trade. One post at a time: a counter shift and a workshop shift end each other.
 *  - G-7 MENTOR MODE: a child (profile 'child') beside an adult who has a higher rank in that trade learns MENTOR_MUL times as fast:
 *    at a counter the child joins the adult as the apprentice (one adult + one apprentice per counter), in a workshop both join the crew.
 *    The child still does the work for real (his XP only comes from the units sold / finished); the adult's own XP is unchanged.
 *  - Shifts teach the basics only: XP stops at rank SHIFT_RANK_CAP (mastery still comes from making the goods). A shift
 *    ends by itself when the member goes offline or walks away; offline characters never earn from it (no AFK farming).
 *  - Village (NPC) shopkeepers and crews have no ranks in this game, so they earn nothing; nothing is minted: only XP and speed.
 */
import type { GameEvent, GameState, PlacedBuild } from './types.ts';
import { RECIPES } from './data.ts';
import { CONTAINER_REACH, isContainer } from './container.ts';
import { MARKET_PAD, villageMarket } from './market.ts';
import { PROF_RANK_XP, craftProf, rankFromXp, type Profession } from './professions.ts';
import { siteInfo, ensureProd, type Prod } from './production.ts';
import { emitSignal } from './quests.ts';
import type { Shop } from './shops.ts';

export const SHIFT_REACH = CONTAINER_REACH + 1.5;
/** A shift teaches up to this rank (Journeyman-level basics); beyond that the member has to make the goods himself. */
export const SHIFT_RANK_CAP = 3;
export const HELP_BASE = 0.5;
export const HELP_PER_RANK = 0.1;
/** G-7 mentor mode: a child learns this many times faster beside an adult who knows the trade better. */
export const MENTOR_MUL = 2;

export const isChild = (state: GameState, pid: string): boolean => state.players?.[pid]?.profile === 'child';

export type ShiftResult = 'ok' | 'bad' | 'far' | 'denied' | 'taken' | 'offline';
interface Env {
  events: GameEvent[];
}
type StandBuild = PlacedBuild & { shop?: Shop };

export const posOf = (state: GameState, pid: string): { x: number; z: number } | undefined =>
  pid === state.activeId ? state.player.position : (state.slices[pid] as unknown as { player?: { position: { x: number; z: number } } } | undefined)?.player?.position;
export const isOnline = (state: GameState, pid: string): boolean => !!state.players?.[pid]?.online;

/** Resource goods that no recipe makes: the trade of whoever gathers them. */
const RAW_PROF: Readonly<Record<string, Profession>> = { wood: 'woodcutter', stone: 'miner', scrap: 'miner', fiber: 'forager', meat: 'forager', hide: 'tailor' };
/** The trade that selling this item teaches: a recipe's own trade, else the resource's. */
export function itemProf(item: string): Profession | undefined {
  const r = RECIPES.find((x) => x.output === item);
  return RAW_PROF[item] ?? (r ? craftProf(r) : undefined);
}

/** Skills are keyed by the character id (`player.id`, e.g. 'hero' in a solo game), which is not always the member id. */
export const skillKey = (state: GameState, pid: string): string => (pid === state.activeId ? state.player.id : (state.slices[pid] as unknown as { player?: { id?: string } } | undefined)?.player?.id) ?? pid;
const xpOf = (state: GameState, pid: string, p: Profession): number => ((state.skills?.[skillKey(state, pid)] as { xp?: Partial<Record<Profession, number>> } | undefined)?.xp?.[p]) ?? 0;
export const shiftRank = (state: GameState, pid: string, p: Profession | undefined): number => (p ? rankFromXp(xpOf(state, pid, p)) : 0);

/** n XP in trade p for member pid (any member, not only the active one); stops at the shift cap; one toast per new rank. */
export function shiftXp(state: GameState, env: Env, pid: string, p: Profession | undefined, n: number, by?: string): void {
  if (!p || !(n > 0)) return;
  const rec = state.skills?.[skillKey(state, pid)] as ({ xp?: Partial<Record<Profession, number>> } & object) | undefined;
  if (!rec) return;
  const xp = (rec.xp ??= {});
  const cap = PROF_RANK_XP[SHIFT_RANK_CAP]!;
  const cur = xp[p] ?? 0;
  if (cur >= cap) return;
  const before = rankFromXp(cur);
  xp[p] = Math.min(cap, cur + Math.floor(n));
  const after = rankFromXp(xp[p]!);
  if (after > before) env.events.push({ type: 'toast', key: `toast.prof_up_${p}`, args: { rank: after }, pid });
  if (by && after >= SHIFT_RANK_CAP && before < SHIFT_RANK_CAP) graduate(state, env, pid, by, p);
}

/** G-7b: a child who reaches the basics (rank SHIFT_RANK_CAP) beside a mentor graduates: both get a toast, the family book keeps it (once per child and trade). */
export interface Grad {
  kid: string;
  by: string;
  prof: Profession;
}
export const gradsOf = (state: GameState): Grad[] => ((state.market as { grads?: Grad[] } | undefined)?.grads ?? []);
function graduate(state: GameState, env: Env, kid: string, by: string, prof: Profession): void {
  const m = state.market as ({ grads?: Grad[] } & object) | undefined;
  if (!m) return;
  const list = (m.grads ??= []);
  if (list.some((g) => g.kid === kid && g.prof === prof)) return;
  list.push({ kid, by, prof });
  if (list.length > 60) list.shift();
  env.events.push({ type: 'toast', key: 'toast.mentor_grad', args: { prof }, pid: kid }, { type: 'toast', key: 'toast.mentor_taught', args: { prof }, pid: by });
}

/** Who is standing at this counter right now (online and close), else null. */
export function standerOf(state: GameState, b: PlacedBuild): string | null {
  const pid = (b as StandBuild).shop?.stand;
  if (!pid || !isOnline(state, pid)) return null;
  const p = posOf(state, pid);
  return p && Math.hypot(b.x - p.x, b.z - p.z) <= SHIFT_REACH ? pid : null;
}

/** The child learning beside the adult at this counter (online, close, and an adult is standing), else null. */
export function apprenticeOf(state: GameState, b: PlacedBuild): string | null {
  const pid = (b as StandBuild).shop?.app;
  if (!pid || !isOnline(state, pid) || !standerOf(state, b)) return null;
  const p = posOf(state, pid);
  return p && Math.hypot(b.x - p.x, b.z - p.z) <= SHIFT_REACH ? pid : null;
}
/** Does pid learn at MENTOR_MUL here? A child, with an adult among `peers` who ranks higher in trade p. */
export function mentorOf(state: GameState, pid: string, p: Profession | undefined, peers: readonly string[]): string | undefined {
  if (!p || !isChild(state, pid)) return undefined;
  const mine = shiftRank(state, pid, p);
  let best: string | undefined;
  for (const q of peers) if (q !== pid && !isChild(state, q) && shiftRank(state, q, p) > mine && (!best || shiftRank(state, q, p) > shiftRank(state, best, p))) best = q;
  return best;
}
export const mentored = (state: GameState, pid: string, p: Profession | undefined, peers: readonly string[]): boolean => !!mentorOf(state, pid, p, peers);
/**
 * G-7b: XP for a child who may be mentored (x MENTOR_MUL beside a higher-ranked adult). Each mentored lesson is the quest signal
 * `mentor:learn` and the lesson that takes the child to rank SHIFT_RANK_CAP is `mentor:rank3` (quest «Teach an apprentice»).
 * Signals go out only when XP really landed, so a capped child or an adult teaches nothing.
 */
function learnXp(state: GameState, env: Env, pid: string, p: Profession | undefined, n: number, peers: readonly string[]): void {
  const by = mentorOf(state, pid, p, peers);
  const xp0 = p ? xpOf(state, pid, p) : 0;
  shiftXp(state, env, pid, p, n * (by ? MENTOR_MUL : 1), by);
  if (!by || !p || xpOf(state, pid, p) <= xp0) return;
  emitSignal(state, 'mentor:learn', env);
  if (rankFromXp(xp0) < SHIFT_RANK_CAP && rankFromXp(xpOf(state, pid, p)) >= SHIFT_RANK_CAP) emitSignal(state, 'mentor:rank3', env);
}
/** XP of one sale at a counter: the member standing there (unless he is the buyer) and the apprentice (x MENTOR_MUL when mentored). */
export function counterXp(state: GameState, env: Env, b: PlacedBuild, item: string, n: number, buyer?: string): void {
  const st = standerOf(state, b);
  if (!st) return;
  const p = itemProf(item);
  if (st !== buyer) shiftXp(state, env, st, p, n);
  const app = apprenticeOf(state, b);
  if (app && app !== buyer) learnXp(state, env, app, p, n, [st]);
}

const clearShifts = (state: GameState, pid: string): void => {
  for (const b of state.builds as StandBuild[]) {
    if (b.shop?.stand === pid) delete b.shop.stand;
    if (b.shop?.app === pid) delete b.shop.app;
  }
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  if (p?.shift) delete p.shift[pid];
};

export function shopStand(state: GameState, cmd: { type: 'shopStand'; uid: string; on: boolean }): ShiftResult {
  const pid = state.activeId;
  const b = state.builds.find((x) => x.uid === cmd.uid) as StandBuild | undefined;
  if (!b || !isContainer(b) || !b.shop || typeof cmd.on !== 'boolean') return 'bad';
  if (!cmd.on) {
    if (b.shop.app === pid) {
      delete b.shop.app;
      return 'ok';
    }
    if (b.shop.stand !== pid && b.owner !== pid) return 'denied';
    delete b.shop.stand;
    delete b.shop.app; // no adult at the counter: the apprentice goes too
    return 'ok';
  }
  if (!isOnline(state, pid)) return 'offline';
  if (b.owner !== pid && b.access !== 'family' && b.access !== 'public') return 'denied';
  if (Math.hypot(b.x - state.player.position.x, b.z - state.player.position.z) > CONTAINER_REACH) return 'far';
  const cur = standerOf(state, b);
  if (cur === pid) return 'ok';
  if (cur) {
    // G-7: a child may join an adult at the counter as the apprentice (one apprentice per counter)
    if (!isChild(state, pid) || isChild(state, cur) || apprenticeOf(state, b)) return 'taken';
    clearShifts(state, pid);
    b.shop.app = pid;
    return 'ok';
  }
  clearShifts(state, pid);
  b.shop.stand = pid;
  delete b.shop.app;
  return 'ok';
}

export function jobShift(state: GameState, cmd: { type: 'jobShift'; site: string; on: boolean }): ShiftResult {
  const pid = state.activeId;
  const si = siteInfo(state, cmd.site);
  if (!si || typeof cmd.on !== 'boolean') return 'bad';
  const p = ensureProd(state);
  if (!cmd.on) {
    if (p.shift) delete p.shift[pid];
    return 'ok';
  }
  if (!isOnline(state, pid)) return 'offline';
  if (!nearVillage(state, si.v, state.player.position)) return 'far';
  clearShifts(state, pid);
  (p.shift ??= {})[pid] = cmd.site;
  return 'ok';
}

function nearVillage(state: GameState, v: string, pos: { x: number; z: number } | undefined): boolean {
  const m = villageMarket(state, v);
  return !!m && !!pos && Math.hypot(m.center.x - pos.x, m.center.z - pos.z) <= m.radius + MARKET_PAD;
}

/** Valid helpers per site, one per job slot in pid order (stable, deterministic). Members who went offline or walked away are dropped. */
export function helpersBySite(state: GameState): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  if (!p?.shift) return out;
  for (const pid of Object.keys(p.shift).sort()) {
    const site = p.shift[pid]!;
    const si = siteInfo(state, site);
    if (!si || !isOnline(state, pid) || !nearVillage(state, si.v, posOf(state, pid))) {
      delete p.shift[pid];
      continue;
    }
    const list = out.get(site) ?? [];
    if (list.length < si.spec.slots) list.push(pid);
    out.set(site, list);
  }
  return out;
}
/** Extra work speed a helper gives the job he stands at (rank in the recipe's trade makes him faster). */
export const helpAdd = (state: GameState, pid: string, recipeId: string): number => {
  const r = RECIPES.find((x) => x.id === recipeId);
  return HELP_BASE + HELP_PER_RANK * shiftRank(state, pid, r ? craftProf(r) : undefined);
};
/** A finished unit under a helper's hands: 1 XP each in the recipe's trade. */
export function helperXp(state: GameState, env: Env, pid: string, recipeId: string, units: number, peers: readonly string[] = []): void {
  const r = RECIPES.find((x) => x.id === recipeId);
  const p = r ? craftProf(r) : undefined;
  learnXp(state, env, pid, p, units, peers); // G-7 / G-7b
}

/** UI read model of a workshop post: is the member standing in the crew, which trade it teaches, his rank and whether the basics are done. */
export function shiftInfo(state: GameState, pid: string, site: string) {
  const si = siteInfo(state, site);
  const rec = si ? RECIPES.find((x) => x.id === si.spec.recipe) : undefined;
  const prof = rec ? craftProf(rec) : undefined;
  const p = (state.market as { prod?: Prod } | undefined)?.prod;
  const rank = shiftRank(state, pid, prof);
  const peers = Object.keys(p?.shift ?? {}).filter((q) => p!.shift![q] === site && q !== pid && isOnline(state, q));
  return { on: p?.shift?.[pid] === site, prof, rank, capped: rank >= SHIFT_RANK_CAP, add: HELP_BASE + HELP_PER_RANK * rank, mentor: mentored(state, pid, prof, peers) };
}
