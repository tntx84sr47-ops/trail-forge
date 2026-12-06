import type { GameState } from './types.ts';
import { sanitizeXp, type ProfXp } from './professions.ts';

export const SKILL_BRANCHES = ['builder', 'tracker', 'trader', 'farmer'] as const;
export type SkillBranch = (typeof SKILL_BRANCHES)[number];
/**
 * K7 points per branch; `xp` = I8 profession experience (earned by doing, kept on respec — shared/professions.ts);
 * `marksman` = RANGED-1 R-I2 sling + bow rank 0..5 (optional: old saves read 0; same pool of 20 learnable ranks, refunded on respec).
 */
export type SkillRanks = Record<SkillBranch, number> & { xp?: ProfXp; marksman?: number };
export const SKILL_MAX_RANK = 5;
export const FAMILY_IDS = ['hero', 'jacqueline'] as const;

export function emptyRanks(): SkillRanks {
  return { builder: 0, tracker: 0, trader: 0, farmer: 0 };
}

export function defaultSkills(): Record<string, SkillRanks> {
  return { hero: emptyRanks(), jacqueline: emptyRanks() };
}

export function sanitizeSkills(raw: unknown): Record<string, SkillRanks> {
  const out = defaultSkills();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of Object.keys(out)) {
    const r = (raw as Record<string, Partial<SkillRanks>>)[id];
    if (!r) continue;
    for (const b of SKILL_BRANCHES) {
      const n = Number(r[b]);
      out[id]![b] = Number.isFinite(n) ? Math.max(0, Math.min(SKILL_MAX_RANK, Math.floor(n))) : 0;
    }
    const mk = Number((r as { marksman?: unknown }).marksman);
    if (Number.isFinite(mk) && mk > 0) out[id]!.marksman = Math.min(SKILL_MAX_RANK, Math.floor(mk));
    const xp = sanitizeXp((r as { xp?: unknown }).xp);
    if (xp) out[id]!.xp = xp;
  }
  return out;
}

export function ranksOf(state: GameState, id: string): SkillRanks {
  return state.skills[id] ?? emptyRanks();
}

export function spentPoints(r: SkillRanks): number {
  return SKILL_BRANCHES.reduce((n, b) => n + r[b], 0) + (r.marksman ?? 0);
}

/** One point per level after the first, but never more than the ranks still learnable (PROGRESSION-2: no unspendable points). */
export function skillPointsFree(state: GameState, id: string): number {
  const spent = spentPoints(ranksOf(state, id));
  const open = SKILL_BRANCHES.length * SKILL_MAX_RANK - spent; // 20 ranks in all; marksman (RANGED-1) draws from the same pool
  return Math.max(0, Math.min(open, state.vitals.level - 1 - spent));
}

export interface SkillEffects {
  /** own: extra gather speed (builder) */
  gather: number;
  /** own: sprint/swim stamina drain reduction (tracker) */
  staminaCut: number;
  /** clan: best trader rank prices apply to everyone */
  price: number;
  /** clan: joint build — delivered project materials count extra (sum of builders) */
  project: number;
  /** clan: crops ripen faster (best farmer) */
  farmCut: number;
  /** family stash: two trained family members pool their bags */
  bagSlots: number;
}

export function skillEffects(state: GameState): SkillEffects {
  const me = ranksOf(state, state.player.id);
  const fam = FAMILY_IDS.map((id) => ranksOf(state, id));
  const best = (b: SkillBranch) => Math.max(...fam.map((r) => r[b]));
  const sum = (b: SkillBranch) => fam.reduce((n, r) => n + r[b], 0);
  const trained = fam.filter((r) => spentPoints(r) > 0).length;
  return {
    gather: me.builder * 0.08,
    staminaCut: Math.min(0.5, me.tracker * 0.1),
    price: Math.min(0.3, best('trader') * 0.05),
    project: Math.min(0.75, sum('builder') * 0.1),
    farmCut: Math.min(0.5, best('farmer') * 0.1),
    bagSlots: trained >= 2 ? 4 : 0,
  };
}

// ==== RANGED-1 R-I2 (ITEMS): marksman — sling and bow ====

/** The ranged tools the marksman rank trains (COMBAT data/ranged.json ids). */
export const MARKSMAN_TOOLS = ['sling', 'bow'] as const;

/** Whose skills a COMBAT member id reads: the active member is `state.player.id` ('hero' / 'jacqueline'). */
const skillId = (state: GameState, pid: string): string => (pid === state.activeId ? state.player.id : pid);

/**
 * Marksman rank 0..5 of a member for a ranged tool (sling / bow), for COMBAT's `masteryOf(state, pid, tool, rank)`:
 * rank 5 = the 25 % skill share of the mastery (docs/combat/RANGED-1.md §2). 0 for any other tool.
 */
export function rangedRank(state: GameState, pid: string, tool: string): number {
  if (!(MARKSMAN_TOOLS as readonly string[]).includes(tool)) return 0;
  return Math.max(0, Math.min(SKILL_MAX_RANK, Math.floor(ranksOf(state, skillId(state, pid)).marksman ?? 0)));
}

/** Spend one skill point on the marksman track (the `spendSkill` command with branch 'marksman'). */
export function spendMarksman(state: GameState, toast: (key: string) => void): boolean {
  const me = state.player.id;
  if (!(me in state.skills)) return false;
  const r = ranksOf(state, me);
  if ((r.marksman ?? 0) >= SKILL_MAX_RANK || skillPointsFree(state, me) < 1) {
    toast('toast.skill_no');
    return false;
  }
  r.marksman = (r.marksman ?? 0) + 1;
  toast('toast.skill_up');
  return true;
}
