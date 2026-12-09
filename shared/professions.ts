/**
 * ITEMS I8 — professions learned by doing, on top of the K7 skill points (shared/skills.ts).
 *
 * Five professions, every family member has their own: smith (crafting tools), tailor (crafting clothes), woodcutter (trees),
 * miner (stone, scrap), forager (fiber). Experience comes only from that member's own work (one point per crafted item /
 * gathered unit): nothing is earned by itself, by hired helpers or offline, and nobody is assigned to a job (no child labour).
 * Ranks 0..5 at fixed thresholds — finite, so a rank 5 smith is a goal, not an endless grind. No class lock: anyone can learn
 * every profession, and they never decay.
 *
 * Effects (only for that work):
 * - smith / tailor rank feeds the craft-odds "profession" input (weight .45, quality.ts) for tools / clothes as
 *   max(K7 branch rank, profession rank) — a player who put points into builder/tracker before I8 loses nothing;
 * - woodcutter / miner / forager: +5 % gather speed per rank for that resource only (on top of the K7 builder bonus).
 *
 * Respec rule: `resetSkills` refunds the K7 points (free, any time, as before); profession experience is earned, so a respec
 * keeps it. Stored as `state.skills[memberId].xp` so it is saved, room-synced and sanitised with the skill ranks.
 */
import type { Recipe } from './data.ts';
import type { GameEvent, GameState } from './types.ts';

export const PROFESSIONS = ['smith', 'tailor', 'woodcutter', 'miner', 'forager'] as const;
export type Profession = (typeof PROFESSIONS)[number];
export type ProfXp = Partial<Record<Profession, number>>;

/** Experience needed for rank 1..5 (rank 5 = 300 crafted tools or ~300 logs: weeks of family play, not hours). */
export const PROF_RANK_XP: readonly number[] = [0, 10, 35, 90, 180, 300];
export const PROF_MAX_RANK = 5;
/** Extra gather speed per profession rank, for that resource only. */
export const PROF_GATHER = 0.05;

/** Which profession a gather kind trains (carcass trains nothing: hunting is not a profession here). */
export const GATHER_PROF: Readonly<Record<string, Profession>> = { tree: 'woodcutter', stone: 'miner', scrap: 'miner', fiber: 'forager' };
/** Which profession a recipe trains and benefits from (by its category). */
export function craftProf(r: Pick<Recipe, 'meta'> | undefined): Profession | undefined {
  const cat = r?.meta?.cat;
  // G139: materials/build also train the smith; food trains the forager — owner saw zero XP on most crafts.
  if (cat === 'tools' || cat === 'materials' || cat === 'build') return 'smith';
  if (cat === 'clothes') return 'tailor';
  if (cat === 'food') return 'forager';
  // LEAD: weapons and horse gear trained nothing (21 recipes gave no profession XP): weapons are smith work; horse gear follows its material.
  if (cat === 'weapons') return 'smith';
  if (cat === 'horse') {
    const out = (r as Partial<Recipe>).output ?? '';
    if (out === 'hay' || out === 'feed') return 'forager';
    return HORSE_SMITH.has(out) ? 'smith' : 'tailor';
  }
  return undefined;
}
/** Horse gear made of metal (the rest is leather, rope or cloth = tailor). */
const HORSE_SMITH: ReadonlySet<string> = new Set(['horseshoe', 'iron_stirrups', 'iron_shoes', 'studded_shoes']);

export function rankFromXp(xp: number): number {
  let r = 0;
  for (let i = 1; i <= PROF_MAX_RANK; i++) if (xp >= PROF_RANK_XP[i]!) r = i;
  return r;
}

/** Profession experience of a member (missing = none). */
export function profXp(state: GameState, id: string = state.player.id): ProfXp {
  return ((state.skills?.[id] as { xp?: ProfXp } | undefined)?.xp ?? {}) as ProfXp;
}
export const profRank = (state: GameState, p: Profession, id: string = state.player.id): number => rankFromXp(profXp(state, id)[p] ?? 0);

/** Progress for the UI: rank, xp, next threshold (null at max). */
export function profProgress(state: GameState, p: Profession, id: string = state.player.id): { rank: number; xp: number; next: number | null; from: number } {
  const xp = Math.floor(profXp(state, id)[p] ?? 0);
  const rank = rankFromXp(xp);
  return { rank, xp, from: PROF_RANK_XP[rank]!, next: rank >= PROF_MAX_RANK ? null : PROF_RANK_XP[rank + 1]! };
}

/** Add experience for the active member; toasts once per new rank. Members without a skill record (guests) learn nothing. */
export function profGain(state: GameState, p: Profession | undefined, n: number, events: GameEvent[]): void {
  if (!p || !(n > 0)) return;
  const rec = state.skills?.[state.player.id] as ({ xp?: ProfXp } & object) | undefined;
  if (!rec) return;
  const xp = (rec.xp ??= {});
  const before = rankFromXp(xp[p] ?? 0);
  const cap = PROF_RANK_XP[PROF_MAX_RANK]!;
  xp[p] = Math.min(cap, (xp[p] ?? 0) + n);
  const after = rankFromXp(xp[p]!);
  if (after > before) events.push({ type: 'toast', key: `toast.prof_up_${p}`, args: { rank: after } });
}

/** Gather training hook (one point per unit). */
export const profGather = (state: GameState, kind: string, units: number, events: GameEvent[]): void =>
  profGain(state, GATHER_PROF[kind], units, events);

/** Gather speed factor of the active member for this resource kind. */
export function profGatherMul(state: GameState, kind: string): number {
  const p = GATHER_PROF[kind];
  return p ? 1 + PROF_GATHER * profRank(state, p) : 1;
}

/** Sanitise a member's xp record (save load): known professions, finite, 0..cap. */
export function sanitizeXp(raw: unknown): ProfXp | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: ProfXp = {};
  const cap = PROF_RANK_XP[PROF_MAX_RANK]!;
  for (const p of PROFESSIONS) {
    const n = Number((raw as Record<string, unknown>)[p]);
    if (Number.isFinite(n) && n > 0) out[p] = Math.min(cap, Math.floor(n));
  }
  return Object.keys(out).length ? out : undefined;
}
