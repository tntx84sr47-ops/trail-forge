/**
 * LEAD — STARTING CAPITAL (owner 2026-12-08: "besides the player, everyone in the family and the villages themselves get a
 * reasonable starting capital"). Before: every member started with 40 coins and a village treasury with 12-20 coins, so a
 * village could not pay for even one wish (G-4) or a few counter sales, and a child had almost nothing to spend.
 *
 *  - Every family member: a purse of at least MEMBER_START coins (their own money: money is per person, owner Q6).
 *  - Every village: a treasury of at least villageCapital(pop) = max(VILLAGE_MIN, pop × VILLAGE_PER_RESIDENT) coins.
 *
 * ONE-TIME and idempotent: a top-up (never a reduction), granted once per member (flag `cap` on their roster entry + `market.capital.m`) and once per
 * village id (`market.capital.v`), all saved with the world. New worlds get it at creation, a member who joins later gets it when they join, and
 * an existing family world gets it once on its next load (owner rule: family worlds are never broken by updates — nobody loses
 * anything, nobody is granted twice). This is the only place coins are created besides the existing trader faucet.
 */
import type { GameState } from './types.ts';
import { acct, ensureMarket } from './market.ts';

/** Tunable in one place (soak sweeps, a future parent setting). */
export const CAPITAL = { member: 150, perResident: 10, min: 60 };
export const MEMBER_START = CAPITAL.member;
export const VILLAGE_PER_RESIDENT = CAPITAL.perResident;
export const VILLAGE_MIN = CAPITAL.min;

export interface CapitalState {
  /** Village ids that already got their starting treasury. */
  v: string[];
  /** Member ids that got their purse (what a solo save keeps: the market is in the save blob, the roster is not). */
  m: string[];
}

export const villageCapital = (pop: number): number => Math.max(CAPITAL.min, Math.round(Math.max(0, pop) * CAPITAL.perResident));

function capitalOf(state: GameState): CapitalState {
  const mk = ensureMarket(state) as { capital?: CapitalState };
  const c = mk.capital;
  if (c && Array.isArray(c.v) && Array.isArray(c.m)) return c;
  const ids = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
  mk.capital = { v: ids(c?.v), m: ids(c?.m) };
  return mk.capital;
}

/**
 * Top up every member and village that has not had its starting capital yet. Safe to call any number of times. Returns coins added.
 * A member counts as granted when their roster entry carries `cap` (rooms: survives the seed-host rename) or their id is in
 * `market.capital.m` (solo saves). `fromSave`: a solo save was just applied over a fresh game, whose roster flags belong to the
 * fresh game, not to the save — only the save's own list counts then.
 */
export function grantStartCapital(state: GameState, opts: { fromSave?: boolean } = {}): number {
  const c = capitalOf(state);
  let added = 0;
  for (const v of state.villages ?? []) {
    if (!v?.id || c.v.includes(v.id) || !v.stock) continue;
    const pop = Array.isArray(v.population) ? v.population.length : 0;
    const want = villageCapital(pop);
    const have = Number.isFinite(v.stock.coins) ? v.stock.coins : 0;
    if (have < want) {
      v.stock.coins = want;
      added += want - have;
    }
    c.v.push(v.id);
  }
  for (const [pid, meta] of Object.entries(state.players ?? {})) {
    const flag = meta as unknown as { cap?: 1 };
    if (c.m.includes(pid) || (flag.cap && !opts.fromSave)) continue; // granted before (nothing is written: a restore stays byte-identical)
    const a = acct(state, pid);
    if (!a) continue;
    const have = Number.isFinite(a.coins) ? a.coins : 0;
    if (have < CAPITAL.member) {
      a.coins = CAPITAL.member;
      added += CAPITAL.member - have;
    }
    flag.cap = 1;
    c.m.push(pid);
  }
  return added;
}

/** A brand-new world on the same game (newGame): its freshly seeded villages get their treasury again. */
export function regrantVillages(state: GameState): number {
  const c = capitalOf(state);
  c.v = [];
  return grantStartCapital(state);
}

