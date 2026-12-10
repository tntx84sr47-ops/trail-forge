/**
 * LEAD G-8b — THE COURIER CALLING (GUILD-ECONOMY-1 §4.8: "Courier / Explorer: routes, maps, peddling, no theft in any mode").
 * A ladder of its own (NOT an entry of PROFESSIONS: that list drives gathering and the Skills window, which stay untouched):
 *  - XP comes only from REAL deliveries: a trade pack delivered, a freight job delivered. Each pays road metres / COURIER_M_PER_XP
 *    (1..COURIER_XP_MAX), +50 % at most for a big load, x1.25 with a hitched cart; the same route again inside COURIER_REPEAT_SEC pays a quarter
 *    (no ping-pong farming between two family members). Nothing is minted: only XP and counters.
 *  - Ranks 0..5 on the profession curve (PROF_RANK_XP), titles Runner .. Legend (RU/EN in the UI).
 *  - Perk: a seasoned courier packs and drives better: the load / weather / mud slowdown of a loaded cart (G-8a) shrinks by COURIER_EASE per rank.
 *  - Stored in `market.courier[pid]` (kept by ensureMarket): old saves and family worlds are never touched. Every mode, children included
 *    (they really walk the route); nothing here can hurt anybody.
 */
import type { GameEvent, GameState } from './types.ts';
import { villageMarket } from './market.ts';
import { PROF_MAX_RANK, PROF_RANK_XP, rankFromXp } from './professions.ts';
import { routeLength } from './world/route-length.ts';
import { emitSignal } from './quests.ts';

export const COURIER_M_PER_XP = 80;
export const COURIER_XP_MAX = 25;
export const COURIER_LOAD_UNITS = 40;
export const COURIER_LOAD_BONUS = 0.5;
export const COURIER_CART_BONUS = 1.25;
export const COURIER_REPEAT_SEC = 900;
export const COURIER_REPEAT_MUL = 0.25;
/** G-8c Explorer: XP for being the first of the family to reach a place. Each place pays once per world, so it cannot be farmed. */
export const EXPLORE_XP_VILLAGE = 10;
export const EXPLORE_XP_PLACE = 3;
/** Straight distance x this when there is no trail graph (world v1), same as freight quotes. */
export const COURIER_ROAD = 1.25;
/** G-8c: a delivery over this many road metres (v1 villages are 117-286 m apart) counts as a far one for the courier quest. */
export const COURIER_FAR_M = 200;
/** Share of the cart slowdown a courier takes off, per rank (rank 5 = 40 %). */
export const COURIER_EASE = 0.08;
export const COURIER_TITLES = ['runner', 'messenger', 'courier', 'pathfinder', 'trailmaster', 'legend'] as const;
export type CourierTitle = (typeof COURIER_TITLES)[number];

export interface CourierRec {
  xp: number;
  /** Deliveries counted. */
  n: number;
  /** Road metres delivered. */
  m: number;
  /** Last delivery time (sim seconds) per route key. */
  last: Record<string, number>;
  /** G-8c: places this member was the first of the family to find (villages, map places). */
  f?: number;
}
interface Env {
  events: GameEvent[];
}

const recs = (state: GameState): Record<string, CourierRec> | undefined => (state.market as { courier?: Record<string, CourierRec> } | undefined)?.courier;
export const courierRank = (state: GameState, pid: string = state.activeId): number => rankFromXp(recs(state)?.[pid]?.xp ?? 0);
export const courierTitle = (rank: number): CourierTitle => COURIER_TITLES[Math.max(0, Math.min(PROF_MAX_RANK, Math.floor(rank) || 0))]!;
/** Fraction of the cart slowdown a courier of this rank takes off (0..0.4). */
export const courierEase = (rank: number): number => COURIER_EASE * Math.max(0, Math.min(PROF_MAX_RANK, Math.floor(rank) || 0));

/** Road metres between two villages: the trail graph in world v2, straight x COURIER_ROAD otherwise; 0 for an unknown or the same village. */
export function routeMetres(state: GameState, a: string, b: string): number {
  const va = villageMarket(state, a);
  const vb = villageMarket(state, b);
  if (!va || !vb || a === b) return 0;
  const road = state.worldV === 2 ? routeLength(va.center, vb.center) : null;
  return Math.round(road ?? Math.hypot(va.center.x - vb.center.x, va.center.z - vb.center.z) * COURIER_ROAD);
}

/** The XP of one delivery (before the repeat rule). */
export function deliveryXp(metres: number, units: number, cart: boolean): number {
  if (!(metres > 0)) return 0;
  const load = 1 + COURIER_LOAD_BONUS * Math.min(1, Math.max(0, units) / COURIER_LOAD_UNITS);
  const raw = (metres / COURIER_M_PER_XP) * load * (cart ? COURIER_CART_BONUS : 1);
  return Math.max(1, Math.min(COURIER_XP_MAX, Math.round(raw)));
}

/** Records a real delivery from village `from` to `to` by member `pid`. Returns the XP paid (0 when nothing counts). */
export function courierDelivered(state: GameState, env: Env, pid: string, from: string, to: string, units: number, cart: boolean): number {
  const m = routeMetres(state, from, to);
  if (m <= 0) return 0;
  const mk = state.market as ({ courier?: Record<string, CourierRec> } & object) | undefined;
  if (!mk) return 0;
  const all = (mk.courier ??= {});
  const r = (all[pid] ??= { xp: 0, n: 0, m: 0, last: {} });
  const key = from < to ? `${from}|${to}` : `${to}|${from}`;
  const again = r.last[key] !== undefined && state.simTime - r.last[key]! < COURIER_REPEAT_SEC;
  const xp = Math.max(1, Math.round(deliveryXp(m, units, cart) * (again ? COURIER_REPEAT_MUL : 1)));
  const before = rankFromXp(r.xp);
  r.xp = Math.min(PROF_RANK_XP[PROF_MAX_RANK]!, r.xp + xp);
  r.n += 1;
  r.m += m;
  r.last[key] = state.simTime;
  const keys = Object.keys(r.last);
  if (keys.length > 24) for (const k of keys.sort((x, y) => r.last[x]! - r.last[y]!).slice(0, keys.length - 24)) delete r.last[k];
  const after = rankFromXp(r.xp);
  if (after > before) env.events.push({ type: 'toast', key: `toast.courier_up_${courierTitle(after)}`, args: { rank: after }, pid });
  // G-8c: the courier quest (data/quests.json courier_road) reads these three signals; a quest that is not active ignores them
  emitSignal(state, 'courier:trip', env, 1);
  if (m >= COURIER_FAR_M) emitSignal(state, 'courier:far', env, 1);
  if (after >= 2) emitSignal(state, 'courier:rank2', env, 1);
  return xp;
}

/** G-8c: the keys that just entered `state.discovered` (a village id or `poi:<id>`; `camp` and `region:` keys pay nothing). Returns the XP paid. */
export function courierExplored(state: GameState, env: Env, pid: string, keys: readonly string[]): number {
  let xp = 0;
  let n = 0;
  for (const k of keys) {
    if (typeof k !== 'string' || k === 'camp' || k.startsWith('region:')) continue; // a damaged save may hold anything in `discovered`
    xp += k.startsWith('poi:') ? EXPLORE_XP_PLACE : EXPLORE_XP_VILLAGE;
    n++;
  }
  const mk = state.market as ({ courier?: Record<string, CourierRec> } & object) | undefined;
  if (!xp || !mk) return 0;
  const r = ((mk.courier ??= {})[pid] ??= { xp: 0, n: 0, m: 0, last: {} });
  const before = rankFromXp(r.xp);
  r.xp = Math.min(PROF_RANK_XP[PROF_MAX_RANK]!, r.xp + xp);
  r.f = (r.f ?? 0) + n;
  const after = rankFromXp(r.xp);
  if (after > before) env.events.push({ type: 'toast', key: `toast.courier_up_${courierTitle(after)}`, args: { rank: after }, pid });
  return xp;
}

/** UI read model: rank, title, XP toward the next rank and the lifetime counters. */
export function courierInfo(state: GameState, pid: string = state.activeId) {
  const r = recs(state)?.[pid];
  const xp = r?.xp ?? 0;
  const rank = rankFromXp(xp);
  const next = rank < PROF_MAX_RANK ? PROF_RANK_XP[rank + 1]! : null;
  return { rank, title: courierTitle(rank), xp, from: PROF_RANK_XP[rank]!, next, deliveries: r?.n ?? 0, metres: r?.m ?? 0, found: r?.f ?? 0, ease: courierEase(rank) };
}

/** Plain walking speed with a load, m/s (the game's walk is 3.8; a loaded cart slows it by caravanInfo's mul). */
export const COURIER_WALK = 3.8;
/** Seconds to cover `metres` on foot with the load / weather factor `mul` (1 = unloaded, clear). */
export const routeEta = (metres: number, mul = 1): number => (metres > 0 ? Math.ceil(metres / (COURIER_WALK * Math.max(0.3, mul))) : 0);

/** One row of the Routes board: what a trade pack route costs in time, and what it teaches. `mul` = the hauler's current cart factor (1 without a cart). */
export function routeRow(state: GameState, from: string, to: string, units: number, mul = 1, cart = false) {
  const metres = routeMetres(state, from, to);
  return { metres, etaSec: routeEta(metres, mul), xp: deliveryXp(metres, units, cart) };
}
