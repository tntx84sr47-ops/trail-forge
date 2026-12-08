/**
 * LEAD G-4 (docs/design/GUILD-ECONOMY-1.md) — VILLAGE NEEDS BOARD. Every village wants a few goods it cannot make itself
 * (the outputs of workshops it does not have) and pays a premium for them from ITS OWN
 * treasury. The wishes change every NEED_PERIOD of play (deterministic from the world seed, the village and the period: every
 * client and the server agree without saving the list); only the progress is saved (`market.needs`).
 *
 *  - needDeliver {villageId, item, qty} : at the village; plain goods from the bag; paid at once (qty × pay) — the village must
 *    be able to pay (nothing is minted); the goods are used up by the village (a sink, like eating); no XP (skills grow only from
 *    the real work that made the goods). A finished wish raises the family's relation with the village.
 *  - Stalls (G-3): villagers also buy a wished-for good from a stall near their village, at up to the wish price.
 *
 * Prices differ by village: a village pays the premium only for what it lacks, so the same rope is worth more in a village
 * without a ropewalk — the reason to carry goods between villages.
 */
import productionJson from '../data/production.json';
import type { GameEvent, GameState } from './types.ts';
import { ITEMS, RECIPES } from './data.ts';
import { takePlain } from './inventory.ts';
import type { InvStack } from './types.ts';
import { itemPrice } from './economy.ts';
import { COUNCIL_LEVEL, TRUST_LEVEL, standingOf } from './standing.ts';
import { MARKET_PAD, STOCK_ITEM, claimTx, ensureMarket, txSeen, villageCanPay, villageMarket } from './market.ts';

export const NEED_PERIOD = 3600;
export const NEED_COUNT = 3;
export const NEED_PREMIUM = 1.5;
/** A finished wish raises the relation with the village by this much. */
export const NEED_RELATION = 5;
/** Coins one wish is worth in total (qty × fair) — cheap goods are wanted in bigger amounts. */
const NEED_VALUE = 80;

export interface Need {
  item: string;
  qty: number;
  got: number;
  /** Coins per unit the village pays now. */
  pay: number;
  /** The usual (catalog) price, for the "usually N" hint. */
  fair: number;
}
interface NeedsRec {
  p: number;
  got: Record<string, number>;
  /** G-6 council: the good the family chose as this period's first wish. */
  c?: string;
}
export type NeedsState = Record<string, NeedsRec>;
export type NeedsCommand = { type: 'needDeliver'; villageId: string; item: string; qty: number; txId?: string } | { type: 'needCouncil'; villageId: string; item: string; txId?: string };
export type NeedsResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'poor' | 'done' | 'rank';

interface Env {
  events: GameEvent[];
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });

type Site = { recipe: string; recipes?: string[]; where?: string[] };
const SITES = (productionJson as { sites: Record<string, Site> }).sites;
const fair = (item: string): number => Math.max(1, Math.round(itemPrice(item)));
const outputOf = (rid: string): string | undefined => RECIPES.find((r) => r.id === rid)?.output;

/** Goods this village may wish for: the outputs of workshops it does not have (never a village trade good). Stable order. */
export function needPool(villageId: string): string[] {
  const out: string[] = [];
  const add = (id: string | undefined) => {
    if (id && id in ITEMS && !out.includes(id)) out.push(id);
  };
  for (const s of Object.values(SITES)) if (s.where && !s.where.includes(villageId)) for (const rid of [s.recipe, ...(s.recipes ?? [])]) add(outputOf(rid));
  // Not the seven trade goods: the village counter already buys and sells those, and a premium here would let a player buy at
  // the counter and give the same unit back for more (a coin loop out of the treasury).
  const trade = new Set(Object.values(STOCK_ITEM) as string[]);
  for (let i = out.length - 1; i >= 0; i--) if (trade.has(out[i]!)) out.splice(i, 1);
  return out;
}

/** Small deterministic hash → [0, 1). */
function rand(seed: number, s: string): () => number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const needPeriod = (t: number): number => Math.floor(Math.max(0, t) / NEED_PERIOD);

/** The village's wishes now: NEED_COUNT goods from its pool, the amount by value, the pay with the premium, the progress. */
export function villageNeeds(state: GameState, villageId: string, at: number = state.simTime): Need[] {
  const pool = needPool(villageId);
  if (!pool.length) return [];
  const p = needPeriod(at);
  const R = rand(state.seed ?? 0, `${villageId}:${p}`);
  const st = standingOf(state, villageId);
  const rec = (state.market as { needs?: NeedsState } | undefined)?.needs?.[villageId];
  const left = [...pool];
  const pick: string[] = [];
  // G-6 council: an Elder's friend chose the first wish of this period
  if (st.level >= COUNCIL_LEVEL && rec && rec.p === p && rec.c && left.includes(rec.c)) pick.push(left.splice(left.indexOf(rec.c), 1)[0]!);
  const count = NEED_COUNT + (st.level >= TRUST_LEVEL ? 1 : 0); // a trusted friend hears of one more wish
  while (pick.length < count && left.length) pick.push(left.splice(Math.floor(R() * left.length), 1)[0]!);
  const got = rec && rec.p === p ? rec.got : {};
  return pick.map((item) => {
    const f = fair(item);
    return { item, qty: Math.max(3, Math.min(40, Math.round(NEED_VALUE / f))), got: Math.max(0, Math.floor(got[item] ?? 0)), pay: Math.max(f + 1, Math.round(f * NEED_PREMIUM * st.payMul)), fair: f };
  });
}

/** The open wish for this item in this village (null when it is not wished for or already filled). */
export function needOf(state: GameState, villageId: string, item: string): Need | null {
  const n = villageNeeds(state, villageId).find((x) => x.item === item);
  return n && n.got < n.qty ? n : null;
}

/** Record `n` units toward the wish (the caller has paid and taken the goods). Returns true when the wish is now complete. */
export function needFill(state: GameState, villageId: string, item: string, n: number): boolean {
  const mk = ensureMarket(state) as { needs?: NeedsState };
  const needs = (mk.needs ??= {});
  const p = needPeriod(state.simTime);
  const rec = needs[villageId] && needs[villageId]!.p === p ? needs[villageId]! : (needs[villageId] = { p, got: {} });
  rec.got[item] = (rec.got[item] ?? 0) + n;
  const w = villageNeeds(state, villageId).find((x) => x.item === item);
  const done = !!w && w.got >= w.qty && w.got - n < w.qty;
  if (done) {
    const v = state.villages.find((x) => x.id === villageId);
    if (v) v.relations.player = Math.min(100, (v.relations.player ?? 0) + NEED_RELATION);
  }
  return done;
}

const plainHave = (inv: readonly InvStack[], item: string): number => inv.reduce((a, r) => a + (r.id === item && r.uid === undefined && r.g === undefined && r.dur === undefined ? r.qty : 0), 0);

function near(state: GameState, villageId: string): boolean {
  const m = villageMarket(state, villageId);
  if (!m) return false;
  const p = state.player.position;
  return Math.hypot(m.center.x - p.x, m.center.z - p.z) <= m.radius + MARKET_PAD;
}

export function needDeliver(state: GameState, env: Env, cmd: Extract<NeedsCommand, { type: 'needDeliver' }>): NeedsResult {
  const pid = state.activeId;
  const n = cmd.qty;
  if (!state.players[pid] || !(cmd.item in ITEMS) || typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 999) return 'bad';
  const m = villageMarket(state, cmd.villageId);
  if (!m) return 'bad';
  if (!near(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const w = needOf(state, cmd.villageId, cmd.item);
  if (!w) return 'done';
  if (n > w.qty - w.got) return 'bad';
  if (plainHave(state.inventory, cmd.item) < n) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  const pay = n * w.pay;
  if (!villageCanPay(m, pay)) {
    toast(env, 'toast.market_no_coins', { coins: Math.floor(m.stock.coins) }, pid);
    return 'poor';
  }
  claimTx(state, cmd.txId);
  if (!takePlain(state.inventory, cmd.item, n)) return 'need';
  m.stock.coins -= pay;
  state.coins += pay;
  const done = needFill(state, cmd.villageId, cmd.item, n);
  toast(env, 'toast.need_paid', { n, item: cmd.item, coins: pay }, pid);
  if (done) toast(env, 'toast.need_done', { item: cmd.item, n: NEED_RELATION }, pid);
  return 'ok';
}

/** G-6: an Elder's friend picks the first wish of the current period (once per period); the pay of a chosen wish is the usual one. */
export function needCouncil(state: GameState, env: Env, cmd: Extract<NeedsCommand, { type: 'needCouncil' }>): NeedsResult {
  const pid = state.activeId;
  if (!state.players[pid] || !villageMarket(state, cmd.villageId)) return 'bad';
  if (!near(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (standingOf(state, cmd.villageId).level < COUNCIL_LEVEL) return 'rank';
  if (!needPool(cmd.villageId).includes(cmd.item)) return 'bad';
  if (txSeen(state, cmd.txId)) return 'dup';
  const mk = ensureMarket(state) as { needs?: NeedsState };
  const needs = (mk.needs ??= {});
  const p = needPeriod(state.simTime);
  const rec = needs[cmd.villageId] && needs[cmd.villageId]!.p === p ? needs[cmd.villageId]! : (needs[cmd.villageId] = { p, got: {} });
  if (rec.c) return 'done'; // one choice per period
  claimTx(state, cmd.txId);
  rec.c = cmd.item;
  toast(env, 'toast.need_council', { item: cmd.item }, pid);
  return 'ok';
}

/** Read model for the board's Needs tab. */
export function needsView(state: GameState, pid: string, villageId: string) {
  const m = villageMarket(state, villageId);
  const inv = pid === state.activeId ? state.inventory : (state.slices[pid] as unknown as GameState | undefined)?.inventory ?? [];
  const resetIn = NEED_PERIOD - (Math.max(0, state.simTime) % NEED_PERIOD);
  return {
    needs: villageNeeds(state, villageId).map((w) => ({
      ...w,
      have: plainHave(inv, w.item),
      done: w.got >= w.qty,
    })),
    standing: standingOf(state, villageId),
    council: standingOf(state, villageId).level >= COUNCIL_LEVEL ? needPool(villageId).map((item) => ({ item, fair: fair(item) })) : [],
    chosen: ((state.market as { needs?: NeedsState } | undefined)?.needs?.[villageId]?.p === needPeriod(state.simTime) ? (state.market as { needs?: NeedsState }).needs?.[villageId]?.c : undefined) ?? null,
    treasury: Math.floor(m?.stock.coins ?? 0),
    resetIn: Math.ceil(resetIn),
  };
}
